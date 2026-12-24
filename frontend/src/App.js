import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useMarketplace } from "./context/MarketplaceContext";
import { api } from "./services/api";
import ProductCard from "./features/catalog/ProductCard";
import Icon from "./components/Icon";
import useLocalStorage from "./hooks/useLocalStorage";
import { money } from "./utils/formatters";
import MarketplaceLayout from "./layouts/MarketplaceLayout";
import PortalAccessPage from "./pages/PortalAccessPage";
import ToastMessage from "./components/ToastMessage";
import "./App.css";

const emptyProduct = { name: "", description: "", category: "", price: "", compareAtPrice: "", image: "", stock: "", badge: "" };
const destinations = [
  { code: "US", label: "United States", currency: "USD" },
  { code: "CA", label: "Canada", currency: "CAD" },
  { code: "GB", label: "United Kingdom", currency: "GBP" },
  { code: "DE", label: "Germany", currency: "EUR" },
  { code: "IN", label: "India", currency: "INR" },
  { code: "AU", label: "Australia", currency: "AUD" },
];

function App() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const workspace = pathname === "/seller" || pathname === "/admin";
  const { cart, setCart, wishlist, setWishlist, token, setToken, user, setUser } = useMarketplace();
  const [destination, setDestination] = useLocalStorage("allkart-destination", "US");
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedStore, setSelectedStore] = useState("");
  const [workspaceTab, setWorkspaceTab] = useState("");
  const [drawer, setDrawer] = useState("");
  const [authMode, setAuthMode] = useState("login");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);

  const notify = useCallback((message) => {
    setToast(message);
    window.clearTimeout(notify.timeout);
    notify.timeout = window.setTimeout(() => setToast(""), 3200);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const [productData, categoryData] = await Promise.all([api("/products"), api("/categories")]);
      setProducts(productData.products || []);
      setCategories(categoryData.categories || []);
    } catch (error) {
      notify(error.message);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => { refreshCatalog(); }, [refreshCatalog]);
  useEffect(() => {
    if (!token) return;
    api("/auth/me", { token }).then(({ user: current }) => setUser(current)).catch(() => {
      localStorage.removeItem("allkart-token");
      setToken(null);
      setUser(null);
    });
  }, [setToken, setUser, token]);
  useEffect(() => {
    if (user) setWorkspaceTab(user.role === "admin" ? "overview" : "products");
  }, [user]);

  const filteredProducts = useMemo(() => products.filter((product) => {
    const matchesCategory = category === "All" || product.category === category;
    const text = `${product.name} ${product.description} ${product.category} ${product.seller?.storeName || ""}`.toLowerCase();
    return matchesCategory && (!selectedStore || product.seller?.storeName === selectedStore) && text.includes(query.trim().toLowerCase());
  }), [category, products, query, selectedStore]);
  const wishlistProducts = useMemo(() => products.filter((product) => wishlist.includes(product._id)), [products, wishlist]);
  const sellerStores = useMemo(() => {
    const stores = new Map();
    products.forEach((product) => {
      const name = product.seller?.storeName;
      if (name) stores.set(name, (stores.get(name) || 0) + 1);
    });
    return Array.from(stores, ([name, count]) => ({ name, count }));
  }, [products]);
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartTotal = cart.reduce((total, item) => total + item.product.price * item.quantity, 0);

  function addToCart(product) {
    if (!product.stock) {
      notify("This find is currently sold out.");
      return;
    }
    setCart((current) => {
      const found = current.find((item) => item.product._id === product._id);
      if (found) return current.map((item) => item.product._id === product._id
        ? { ...item, quantity: Math.min(item.quantity + 1, product.stock) } : item);
      return [...current, { product, quantity: 1 }];
    });
    setSelectedProduct(null);
    notify("Added to your bag.");
  }

  function updateQuantity(productId, quantity) {
    setCart((current) => quantity < 1 ? current.filter((item) => item.product._id !== productId)
      : current.map((item) => item.product._id === productId ? { ...item, quantity } : item));
  }

  function toggleWishlist(product) {
    setWishlist((current) => current.includes(product._id)
      ? current.filter((id) => id !== product._id)
      : [...current, product._id]);
    notify(wishlist.includes(product._id) ? "Removed from your wishlist." : "Saved to your wishlist.");
  }

  function showStore(storeName) {
    setSelectedStore(storeName || "");
    setCategory("All");
    setQuery("");
    document.getElementById("discover")?.scrollIntoView({ behavior: "smooth" });
  }

  function signOut() {
    localStorage.removeItem("allkart-token");
    setToken(null);
    setUser(null);
    navigate("/");
    setDrawer("");
    notify("You’re signed out.");
  }

  async function submitAuth(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const result = await api(payload.storeName ? "/auth/seller/register" : payload.mode === "register" ? "/auth/register" : "/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (result.token) {
        localStorage.setItem("allkart-token", result.token);
        setToken(result.token);
        setUser(result.user);
        if (result.user.role === "seller") navigate("/seller");
        if (result.user.role === "admin") navigate("/admin");
        notify(`Welcome${result.user.name ? `, ${result.user.name.split(" ")[0]}` : ""}.`);
        setDrawer("");
      } else {
        notify(result.message);
        setDrawer("");
      }
    } catch (error) { notify(error.message); }
  }

  async function placeOrder(event) {
    event.preventDefault();
    if (!user) {
      notify("Sign in to place your order.");
      setDrawer("auth");
      return;
    }
    const form = new FormData(event.currentTarget);
    const shippingAddress = Object.fromEntries(form.entries());
    try {
      const { order } = await api("/orders", {
        method: "POST",
        token,
        body: JSON.stringify({ shippingAddress, items: cart.map(({ product, quantity }) => ({ product: product._id, quantity })) }),
      });
      setCart([]);
      setDrawer("");
      notify(`Order ${order._id.slice(-7).toUpperCase()} placed. The seller will arrange next steps.`);
      await refreshCatalog();
    } catch (error) { notify(error.message); }
  }

  return (
    <MarketplaceLayout>
      <div className="announcement">
        <span className="announcement-message">A little something extra: discover good finds from independent shops worldwide</span>
        <label className="destination-picker"><Icon name="globe" size={14} /><span>Ship to</span>
          <select aria-label="Ship to country and currency" value={destination} onChange={(event) => setDestination(event.target.value)}>
            {destinations.map((item) => <option value={item.code} key={item.code}>{item.label} · {item.currency}</option>)}
          </select>
        </label>
        <span className="currency-note">Catalog prices in USD</span>
      </div>
      <header className="site-header">
        <button className="brand" onClick={() => { navigate("/"); setCategory("All"); window.scrollTo({ top: 0, behavior: "smooth" }); }} aria-label="AllKart home">
          <span className="brand-mark">A</span><span>AllKart<span className="brand-period">.</span></span>
        </button>
        {pathname === "/" && <div className="header-search search-wrap">
          <Icon name="search" size={19} /><input aria-label="Search products" placeholder="Search products, shops and more..." value={query} onChange={(event) => { setQuery(event.target.value); setSelectedStore(""); }} />
          {query && <button className="search-clear" onClick={() => setQuery("")} aria-label="Clear search">×</button>}
        </div>}
        <div className="header-actions">
          <button className="icon-action" onClick={() => user ? (user.role === "customer" ? setDrawer("orders") : navigate(user.role === "admin" ? "/admin" : "/seller")) : setDrawer("auth")} aria-label={user ? `Account: ${user.name}` : "Sign in"}>
            <Icon name="user" size={20} /><span className="action-label">{user ? (user.role === "customer" ? user.name.split(" ")[0] : "My studio") : "Sign in"}</span>
          </button>
          <button className="icon-action wishlist-action" onClick={() => setDrawer("wishlist")} aria-label={`Wishlist, ${wishlist.length} ${wishlist.length === 1 ? "item" : "items"}`}>
            <Icon name="heart" size={20} /><span className="action-label">Wishlist</span>{wishlist.length > 0 && <span className="action-count">{wishlist.length}</span>}
          </button>
          <button className="icon-action cart-action" onClick={() => setDrawer("cart")} aria-label={`Shopping bag, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}>
            <Icon name="bag" size={20} /><span className="action-label">Bag</span><span className="action-count">{cartCount}</span>
          </button>
        </div>
      </header>
      {pathname === "/" && <nav className="main-nav" aria-label="Main navigation">
        <button onClick={() => { setSelectedStore(""); setCategory("All"); setQuery(""); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Home</button>
        <button onClick={() => document.getElementById("discover")?.scrollIntoView({ behavior: "smooth" })}>Products</button>
        <button onClick={() => document.getElementById("categories")?.scrollIntoView({ behavior: "smooth" })}>Categories</button>
        <button onClick={() => document.getElementById("seller-stores")?.scrollIntoView({ behavior: "smooth" })}>Seller Stores</button>
        <button onClick={() => document.getElementById("about")?.scrollIntoView({ behavior: "smooth" })}>About</button>
      </nav>}

      {workspace && user && ((pathname === "/seller" && user.role === "seller") || (pathname === "/admin" && user.role === "admin"))
        && <Workspace user={user} token={token} tab={workspaceTab} setTab={setWorkspaceTab} notify={notify} refreshCatalog={refreshCatalog} />}
      {workspace && (!user || (pathname === "/seller" ? user.role !== "seller" : user.role !== "admin"))
        && <PortalAccessPage portal={pathname === "/admin" ? "admin" : "seller"} isSignedIn={Boolean(user)} onSignIn={() => setDrawer("auth")} />}

      {pathname === "/" && <>
        <main>
          <section className="hero content-width">
            <div className="hero-copy">
              <span className="hero-kicker"><span className="hero-kicker-dot" /> THE WORLD, A LITTLE MORE LOCAL</span>
              <h1>Find your next<br /><em>favorite thing.</em></h1>
              <p>One-of-a-kind finds, thoughtful everyday essentials and independent shops worth getting to know.</p>
              <button className="button button-dark hero-cta" onClick={() => document.getElementById("discover")?.scrollIntoView({ behavior: "smooth" })}>Explore the marketplace <Icon name="arrow" size={17} /></button>
              <div className="hero-proof"><span className="hero-proof-icon">✦</span><span>Shop small. Discover something extraordinary.</span></div>
            </div>
            <div className="hero-art">
              <img className="hero-image" src="https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=1500&q=88" alt="Curated home and lifestyle objects" />
              <div className="hero-sticker"><span>GOOD THINGS</span><strong>live<br />here</strong><span>ALLKART FINDS</span></div>
              <div className="hero-caption"><span>CURATED FOR YOUR EVERYDAY</span><span>{products.length} independent finds to explore</span></div>
            </div>
          </section>

          <section className="trust-strip content-width" aria-label="Shopping with AllKart">
            <div><span><Icon name="truck" size={21} /></span><p><strong>Shipping from real shops</strong><small>Thoughtfully packed by sellers</small></p></div>
            <div><span><Icon name="shield" size={21} /></span><p><strong>Secure account access</strong><small>Your account stays yours</small></p></div>
            <div><span><Icon name="headset" size={21} /></span><p><strong>People-first support</strong><small>Here when you need us</small></p></div>
            <div><span><Icon name="return" size={21} /></span><p><strong>Easy seller contact</strong><small>Returns arranged with each shop</small></p></div>
          </section>

          <section className="category-section content-width" id="categories">
            <div className="section-heading"><div><span className="eyebrow">A GOOD PLACE TO START</span><h2>Shop by <em>category.</em></h2></div><button className="text-link" onClick={() => { setCategory("All"); setSelectedStore(""); document.getElementById("discover")?.scrollIntoView({ behavior: "smooth" }); }}>View all products <Icon name="arrow" size={16} /></button></div>
            <div className="category-grid">
              {categories.map((item, index) => <button className={`category-tile tile-${index % 5}`} key={item._id || item.name} onClick={() => { setCategory(item.name); document.getElementById("discover")?.scrollIntoView({ behavior: "smooth" }); }}>
                <span className="category-symbol">{item.icon || "✦"}</span><span>{item.name}</span><span className="category-arrow"><Icon name="arrow" size={17} /></span>
              </button>)}
            </div>
          </section>

          <section className="products-section content-width" id="discover">
            <div className="section-heading product-heading">
              <div><span className="eyebrow">FRESH FROM OUR SHOPS</span><h2>{selectedStore ? <>{selectedStore}<em> shop.</em></> : <>Trending <em>right now.</em></>}</h2></div>
              {selectedStore && <button className="text-link" onClick={() => setSelectedStore("")}>Clear store filter <Icon name="arrow" size={16} /></button>}
            </div>
            <div className="filter-row">
              <div className="filter-pills"><button className={category === "All" ? "active" : ""} onClick={() => setCategory("All")}>Everything</button>
                {categories.map((item) => <button key={item._id || item.name} className={category === item.name ? "active" : ""} onClick={() => setCategory(item.name)}>{item.name}</button>)}
              </div><span className="result-count">{filteredProducts.length} finds</span>
            </div>
            {loading ? <div className="empty-state">Finding the good stuff…</div> : filteredProducts.length ? <div className="product-grid">
              {filteredProducts.map((product) => <ProductCard key={product._id} product={product} onSelect={() => setSelectedProduct(product)} onAdd={() => addToCart(product)} onToggleWishlist={() => toggleWishlist(product)} isWishlisted={wishlist.includes(product._id)} onStore={showStore} />)}
            </div> : <div className="empty-state"><span><Icon name="search" size={30} /></span><h3>No finds just yet</h3><p>Try a different search or category.</p><button className="text-link" onClick={() => { setQuery(""); setCategory("All"); setSelectedStore(""); }}>Clear filters <Icon name="arrow" size={16} /></button></div>}
            <button className="button button-outline browse-all" onClick={() => { setQuery(""); setCategory("All"); setSelectedStore(""); }}>Browse all finds <Icon name="arrow" size={16} /></button>
          </section>

          <section className="promo-grid content-width" aria-label="Marketplace collections">
            <article className="promo-card promo-lavender" style={{ backgroundImage: products[0]?.image ? `linear-gradient(90deg, rgba(38, 22, 75, .88), rgba(38, 22, 75, .12)), url("${products[0].image}")` : undefined }}>
              <span className="eyebrow">THE INDEPENDENT EDIT</span><h2>Find the<br /><em>unexpected.</em></h2><p>Meet the makers behind the things you love.</p>
              <button className="button button-light" onClick={() => document.getElementById("seller-stores")?.scrollIntoView({ behavior: "smooth" })}>Meet the shops <Icon name="arrow" size={17} /></button>
            </article>
            <article className="promo-card promo-plum" style={{ backgroundImage: products[1]?.image ? `linear-gradient(90deg, rgba(52, 28, 79, .91), rgba(52, 28, 79, .22)), url("${products[1].image}")` : undefined }}>
              <span className="eyebrow">A LITTLE MORE YOU</span><h2>Everyday,<br /><em>reimagined.</em></h2><p>Good design, thoughtful details, lovely finds.</p>
              <button className="button button-light" onClick={() => document.getElementById("discover")?.scrollIntoView({ behavior: "smooth" })}>Shop the collection <Icon name="arrow" size={17} /></button>
            </article>
          </section>

          <section className="stores-section content-width" id="seller-stores">
            <div className="section-heading"><div><span className="eyebrow">THE PEOPLE BEHIND THE FINDS</span><h2>Independent shops.<br /><em>One good place.</em></h2></div><span className="stores-count">{sellerStores.length} {sellerStores.length === 1 ? "shop" : "shops"} on AllKart</span></div>
            {sellerStores.length ? <div className="store-grid">{sellerStores.slice(0, 4).map((store, index) => {
              const featured = products.find((product) => product.seller?.storeName === store.name);
              return <button className="store-card" key={store.name} onClick={() => showStore(store.name)}>
                <span className={`store-image store-image-${index % 4}`}>{featured?.image && <img src={featured.image} alt="" loading="lazy" />}</span>
                <span className="store-card-info"><strong>{store.name}</strong><small>{store.count} {store.count === 1 ? "find" : "finds"} to discover</small></span><Icon name="arrow" size={18} />
              </button>;
            })}</div> : <div className="stores-empty"><p>Our independent shops are getting ready to meet you.</p><button className="text-link" onClick={() => setDrawer("seller")}>Become a seller <Icon name="arrow" size={16} /></button></div>}
          </section>

          <section className="seller-callout content-width" id="about">
            <div className="seller-photo" role="img" aria-label="Independent maker arranging a collection of handmade goods" />
            <div className="seller-copy"><span className="eyebrow">A MARKETPLACE WITH HEART</span><h2>Good finds.<br /><em>Good people.</em></h2><p>AllKart brings independent sellers and curious shoppers together. Every order supports a real small business, maker, family and dream.</p><button className="button button-dark" onClick={() => setDrawer("seller")}>Open your shop <Icon name="arrow" size={17} /></button></div>
            <span className="seller-doodle">✦</span>
          </section>
        </main>
        <footer className="site-footer">
          <div className="footer-main">
            <div className="footer-brand-block"><button className="brand footer-brand" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><span className="brand-mark">A</span><span>AllKart<span className="brand-period">.</span></span></button><p>A world of thoughtful finds,<br />from shops with a story.</p><div className="social-links" aria-label="Social media"><a href="https://www.instagram.com/" target="_blank" rel="noreferrer" aria-label="Instagram">ig</a><a href="https://www.facebook.com/" target="_blank" rel="noreferrer" aria-label="Facebook">f</a><a href="https://www.pinterest.com/" target="_blank" rel="noreferrer" aria-label="Pinterest">p</a></div></div>
            <div className="footer-links"><strong>Explore</strong><button onClick={() => document.getElementById("discover")?.scrollIntoView({ behavior: "smooth" })}>Products</button><button onClick={() => document.getElementById("categories")?.scrollIntoView({ behavior: "smooth" })}>Categories</button><button onClick={() => document.getElementById("seller-stores")?.scrollIntoView({ behavior: "smooth" })}>Seller stores</button></div>
            <div className="footer-links"><strong>AllKart</strong><button onClick={() => document.getElementById("about")?.scrollIntoView({ behavior: "smooth" })}>Our story</button><button onClick={() => setDrawer("seller")}>Sell on AllKart</button><button onClick={() => setDrawer("auth")}>My account</button></div>
            <div className="footer-note"><span className="eyebrow">SHOP THOUGHTFULLY</span><p>Independent by nature.<br />Global by design.</p><small>Products are listed and priced in USD.</small></div>
          </div>
          <div className="footer-bottom"><span>© {new Date().getFullYear()} AllKart Marketplace</span><span>Made for everywhere <b>✦</b></span></div>
        </footer>
      </>}

      {drawer && <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setDrawer(""); }}>
        <aside className={`side-panel ${drawer === "auth" || drawer === "seller" ? "auth-panel" : ""}`} aria-label={drawer === "cart" ? "Your shopping bag" : "Account panel"}>
          <div className="panel-heading"><div><span className="eyebrow">{drawer === "cart" ? "A FEW GOOD THINGS" : drawer === "orders" ? "YOUR ACCOUNT" : drawer === "wishlist" ? "SAVED FOR LATER" : "WELCOME TO ALLKART"}</span><h2>{drawer === "cart" ? "Your bag" : drawer === "orders" ? "Your orders" : drawer === "wishlist" ? "Your wishlist" : "Come on in."}</h2></div><button className="close-button" onClick={() => setDrawer("")} aria-label="Close">×</button></div>
          {drawer === "cart" && <CartPanel cart={cart} total={cartTotal} updateQuantity={updateQuantity} onCheckout={() => setDrawer("checkout")} />}
          {drawer === "checkout" && <CheckoutPanel onSubmit={placeOrder} user={user} onSignIn={() => setDrawer("auth")} destination={destinations.find((item) => item.code === destination)} />}
          {drawer === "wishlist" && <WishlistPanel products={wishlistProducts} onRemove={toggleWishlist} onAdd={(product) => { addToCart(product); setDrawer(""); }} onSelect={setSelectedProduct} />}
          {drawer === "orders" && <CustomerOrders token={token} />}
          {(drawer === "auth" || drawer === "seller") && <AuthPanel mode={drawer === "seller" ? "seller" : authMode} onModeChange={(mode) => {
            if (mode === "seller") setDrawer("seller");
            else { setDrawer("auth"); setAuthMode(mode); }
          }} onSubmit={submitAuth} />}
        </aside>
      </div>}

      {selectedProduct && <div className="overlay product-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedProduct(null); }}>
        <div className="product-detail"><button className="close-button detail-close" onClick={() => setSelectedProduct(null)} aria-label="Close">×</button><img src={selectedProduct.image || undefined} alt={selectedProduct.name} /><div className="detail-copy"><span className="eyebrow">{selectedProduct.category}</span><h2>{selectedProduct.name}</h2><div className="rating">★★★★★ <span>{selectedProduct.rating ? `${selectedProduct.rating} · ${selectedProduct.reviewCount || 0} reviews` : "A new find"}</span></div><div className="detail-price">{money(selectedProduct.price)} {selectedProduct.compareAtPrice > selectedProduct.price && <del>{money(selectedProduct.compareAtPrice)}</del>}</div><p>{selectedProduct.description}</p><p className="seller-byline">A good find from <strong>{selectedProduct.seller?.storeName || "an independent seller"}</strong></p><button className="button button-dark full-button" disabled={!selectedProduct.stock} onClick={() => addToCart(selectedProduct)}>{selectedProduct.stock ? "Add to bag" : "Sold out"} <Icon name="arrow" size={17} /></button><small className="stock-note">{selectedProduct.stock ? `${selectedProduct.stock} available · Fulfilled by the seller` : "Currently unavailable"}</small></div></div>
      </div>}
      <ToastMessage message={toast} />
    </MarketplaceLayout>
  );
}

function AuthPanel({ mode, onModeChange, onSubmit }) {
  const isSeller = mode === "seller";
  return <div className="auth-content"><div className="auth-tabs"><button className={!isSeller ? "active" : ""} onClick={() => onModeChange("login")}>Sign in</button><button className={isSeller ? "active" : ""} onClick={() => onModeChange("seller")}>Open a shop</button></div>
    <p>{isSeller ? "Share your good work with shoppers everywhere. Seller accounts are reviewed before your shop goes live." : "Your next favorite thing is just around the corner."}</p>
    <form className="form-stack" onSubmit={onSubmit}>
      {isSeller && <><input type="hidden" name="mode" value="seller" /><label>Your name<input name="name" autoComplete="name" required /></label><label>Shop name<input name="storeName" required /></label></>}
      {!isSeller && mode === "register" && <><input type="hidden" name="mode" value="register" /><label>Your name<input name="name" autoComplete="name" required /></label></>}
      {!isSeller && mode !== "register" && <input type="hidden" name="mode" value="login" />}
      <label>Email address<input name="email" type="email" autoComplete="email" required /></label><label>Password<input name="password" type="password" autoComplete={isSeller || mode === "register" ? "new-password" : "current-password"} minLength="8" required /></label>
      <button className="button button-dark full-button" type="submit">{isSeller ? "Apply to sell" : mode === "register" ? "Create your account" : "Sign in"} <span>↗</span></button>
    </form>
    {!isSeller && <button className="auth-switch" onClick={() => onModeChange(mode === "register" ? "login" : "register")}>{mode === "register" ? "Already have an account? Sign in" : "New to AllKart? Create an account"}</button>}
    <small className="auth-footnote">By continuing, you agree to shop kindly and support independent businesses.</small></div>;
}

function CartPanel({ cart, total, updateQuantity, onCheckout }) {
  if (!cart.length) return <div className="empty-bag"><span>♧</span><h3>Your bag is taking a breather.</h3><p>Find something good to bring home.</p></div>;
  return <><div className="cart-items">{cart.map(({ product, quantity }) => <div className="cart-item" key={product._id}><img src={product.image || undefined} alt="" /><div className="cart-item-info"><span>{product.category}</span><strong>{product.name}</strong><b>{money(product.price)}</b><div className="quantity-control"><button onClick={() => updateQuantity(product._id, quantity - 1)} aria-label={`Remove one ${product.name}`}>−</button><span>{quantity}</span><button disabled={quantity >= product.stock} onClick={() => updateQuantity(product._id, quantity + 1)} aria-label={`Add one ${product.name}`}>+</button></div></div><button className="remove-item" onClick={() => updateQuantity(product._id, 0)} aria-label={`Remove ${product.name}`}>×</button></div>)}</div><div className="cart-summary"><div><span>Subtotal</span><strong>{money(total)}</strong></div><small>Shipping and any applicable fees are arranged with each seller.</small><button className="button button-dark full-button" onClick={onCheckout}>Continue to checkout <span>↗</span></button><p>Your order request is sent to the seller.</p></div></>;
}

function WishlistPanel({ products, onRemove, onAdd, onSelect }) {
  if (!products.length) return <div className="empty-bag"><Icon name="heart" size={34} /><h3>Your wishlist is waiting.</h3><p>Save a find you love and it will be right here.</p></div>;
  return <div className="wishlist-items">{products.map((product) => <article className="wishlist-item" key={product._id}>
    <button className="wishlist-item-image" onClick={() => onSelect(product)} aria-label={`View ${product.name}`}><img src={product.image} alt="" /></button>
    <div className="wishlist-item-info"><span>{product.category}</span><strong>{product.name}</strong><b>{money(product.price)}</b><button className="text-link" onClick={() => onAdd(product)} disabled={!product.stock}>{product.stock ? "Add to bag" : "Sold out"}</button></div>
    <button className="remove-item" onClick={() => onRemove(product)} aria-label={`Remove ${product.name} from wishlist`}>×</button>
  </article>)}</div>;
}

function CheckoutPanel({ onSubmit, user, onSignIn, destination }) {
  return <div className="checkout-content"><p>{user ? "Where should your good finds go?" : "Sign in or create an account before placing your order."}</p>{!user ? <button className="button button-dark full-button" onClick={onSignIn}>Sign in to continue ↗</button> : <form className="form-stack" onSubmit={onSubmit}><label>Full name<input name="name" autoComplete="name" defaultValue={user.name} required /></label><label>Street address<input name="line1" autoComplete="street-address" required /></label><div className="form-row"><label>City<input name="city" autoComplete="address-level2" required /></label><label>Postal code<input name="postalCode" autoComplete="postal-code" required /></label></div><label>Country<input name="country" autoComplete="country-name" defaultValue={destination?.label || ""} required /></label><button className="button button-dark full-button" type="submit">Submit order request <span>↗</span></button><small>No online payment is collected. The seller will arrange fulfillment and payment with you.</small></form>}</div>;
}

function CustomerOrders({ token }) {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { api("/orders", { token }).then((data) => setOrders(data.orders || [])).catch((err) => setError(err.message)); }, [token]);
  return <div className="customer-orders">{error && <p className="inline-error">{error}</p>}{orders.length ? orders.map((order) => <article className="order-card" key={order._id}><div><strong>Order {order._id.slice(-7).toUpperCase()}</strong><span className={`status-pill status-${order.status}`}>{order.status}</span></div><p>{order.items.map((item) => `${item.quantity} × ${item.name} (${item.status || order.status})`).join(" · ")}</p><b>{money(order.total)}</b><small>{new Date(order.createdAt).toLocaleDateString()}</small></article>) : !error && <div className="empty-bag"><span>✳</span><h3>No orders just yet.</h3><p>Your next good find is waiting.</p></div>}</div>;
}

function Workspace({ user, token, tab, setTab, notify, refreshCatalog }) {
  const isAdmin = user.role === "admin";
  const tabs = isAdmin ? ["overview", "sellers", "customers", "products", "categories", "orders"] : ["products", "orders"];
  const [data, setData] = useState({ sellers: [], users: [], products: [], orders: [], categories: [] });
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyProduct);
  const [editing, setEditing] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const canLoadSellerListings = isAdmin || user.status === "approved";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const paths = tab === "overview" ? [["sellers", "/admin/sellers"], ["users", "/admin/users"], ["orders", "/admin/orders"], ["products", "/products/mine"]]
        : tab === "sellers" ? [["sellers", "/admin/sellers"]]
          : tab === "customers" ? [["users", "/admin/users"]]
            : tab === "products" ? canLoadSellerListings
              ? [["products", "/products/mine"], ["categories", "/categories"]]
              : [["categories", "/categories"]]
              : tab === "categories" ? [["categories", "/categories"]]
                : [["orders", isAdmin ? "/admin/orders" : "/orders"]];
      const results = await Promise.all(paths.map(async ([key, path]) => [key, (await api(path, { token }))[key] || []]));
      setData((current) => ({ ...current, ...Object.fromEntries(results) }));
    } catch (error) { notify(error.message); }
    finally { setLoading(false); }
  }, [canLoadSellerListings, isAdmin, notify, tab, token]);

  useEffect(() => { load(); }, [load]);
  const setField = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  async function saveProduct(event) {
    event.preventDefault();
    const payload = { ...form, price: Number(form.price), compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : undefined, stock: Number(form.stock) };
    try {
      await api(editing ? `/products/${editing}` : "/products", { token, method: editing ? "PUT" : "POST", body: JSON.stringify(payload) });
      setForm(emptyProduct); setEditing(""); notify(editing ? "Product updated." : "Product listed.");
      await Promise.all([load(), refreshCatalog()]);
    } catch (error) { notify(error.message); }
  }
  async function removeProduct(id) {
    if (!window.confirm("Remove this listing?")) return;
    try { await api(`/products/${id}`, { token, method: "DELETE" }); notify("Listing removed."); await Promise.all([load(), refreshCatalog()]); }
    catch (error) { notify(error.message); }
  }
  async function updateSeller(id, status) {
    try { await api(`/admin/sellers/${id}/status`, { token, method: "PATCH", body: JSON.stringify({ status }) }); notify(`Seller ${status}.`); await load(); }
    catch (error) { notify(error.message); }
  }
  async function toggleCustomer(customer) {
    try { await api(`/admin/users/${customer._id}/status`, { token, method: "PATCH", body: JSON.stringify({ active: !customer.active }) }); notify("Customer account updated."); await load(); }
    catch (error) { notify(error.message); }
  }
  async function changeOrderStatus(order, status) {
    try { await api(`/orders/${order._id}/status`, { token, method: "PATCH", body: JSON.stringify({ status }) }); notify("Order status updated."); await load(); }
    catch (error) { notify(error.message); }
  }
  async function saveCategory(event) {
    event.preventDefault();
    try { await api("/categories", { token, method: "POST", body: JSON.stringify({ name: categoryName }) }); setCategoryName(""); notify("Category added."); await Promise.all([load(), refreshCatalog()]); }
    catch (error) { notify(error.message); }
  }
  async function removeCategory(id) {
    try { await api(`/categories/${id}`, { token, method: "DELETE" }); notify("Category removed."); await Promise.all([load(), refreshCatalog()]); }
    catch (error) { notify(error.message); }
  }
  function startEdit(product) {
    setEditing(product._id);
    setForm({ name: product.name, description: product.description, category: product.category, price: product.price, compareAtPrice: product.compareAtPrice || "", image: product.image, stock: product.stock, badge: product.badge || "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return <main className="workspace content-width"><div className="workspace-top"><div><span className="eyebrow">{isAdmin ? "ALLKART CONTROL ROOM" : "YOUR INDEPENDENT SHOP"}</span><h1>{isAdmin ? "Good morning, admin." : `Welcome to your studio, ${user.name.split(" ")[0]}.`}</h1><p>{isAdmin ? "Manage the marketplace and the people who make it." : user.status === "pending" ? "Your seller application is awaiting approval. You can explore your workspace while you wait." : user.storeName}</p></div><span className={`status-pill status-${user.status}`}>{user.status}</span></div>
    <nav className="workspace-tabs" aria-label="Workspace sections">{tabs.map((item) => <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item}</button>)}</nav>
    {loading ? <div className="empty-state">Loading your workspace…</div> : <>
      {tab === "overview" && <div className="stats-grid">{[["Shops", data.sellers.length], ["Customers", data.users.filter((entry) => entry.role === "customer").length], ["Orders", data.orders.length], ["Products", data.products.length || "—"]].map(([label, value]) => <div className="stat-card" key={label}><span>{label}</span><strong>{value}</strong><small>Across the AllKart marketplace</small></div>)}</div>}
      {tab === "products" && <div className="workspace-columns">
        {(!isAdmin || editing) && <section className="dashboard-card"><div className="dashboard-heading"><div><span className="eyebrow">{editing ? "MAKE IT JUST RIGHT" : "ADD SOMETHING GOOD"}</span><h2>{editing ? "Edit listing" : "List a product"}</h2></div></div>
          {user.role === "seller" && user.status !== "approved" ? <div className="approval-notice">Your shop needs admin approval before you can publish or manage listings.</div> : <form className="form-stack product-form" onSubmit={saveProduct}><label>Product name<input name="name" value={form.name} onChange={setField} required maxLength="140" /></label><label>Description<textarea name="description" value={form.description} onChange={setField} required maxLength="3000" rows="3" /></label><div className="form-row"><label>Category<select name="category" value={form.category} onChange={setField} required><option value="">Choose category</option>{data.categories.map((item) => <option key={item._id}>{item.name}</option>)}</select></label><label>Price (USD)<input name="price" type="number" min="0.01" step="0.01" value={form.price} onChange={setField} required /></label></div><div className="form-row"><label>Compare-at price<input name="compareAtPrice" type="number" min="0" step="0.01" value={form.compareAtPrice} onChange={setField} /></label><label>Inventory<input name="stock" type="number" min="0" step="1" value={form.stock} onChange={setField} required /></label></div><label>Product image URL<input name="image" type="url" value={form.image} onChange={setField} placeholder="https://…" required /></label><label>Small badge (optional)<input name="badge" value={form.badge} onChange={setField} maxLength="40" /></label><div className="form-actions"><button className="button button-dark" type="submit">{editing ? "Save changes" : "Publish listing"} ↗</button>{editing && <button type="button" className="text-link" onClick={() => { setEditing(""); setForm(emptyProduct); }}>Cancel</button>}</div></form>}</section>}
        <section className="dashboard-card listing-card"><div className="dashboard-heading"><div><span className="eyebrow">{isAdmin ? "MARKETPLACE CATALOG" : "YOUR CATALOG"}</span><h2>{isAdmin ? "All listings" : "Your listings"} <small>{data.products.length}</small></h2></div></div>{data.products.length ? <div className="listing-list">{data.products.map((product) => <div className="listing-row" key={product._id}><img src={product.image} alt="" /><div className="listing-details"><strong>{product.name}</strong><span>{product.category} · {product.stock} in stock</span><b>{money(product.price)}</b></div>{isAdmin && <span className="listing-details">{product.seller?.storeName || "Seller listing"}</span>}<button className="text-link" onClick={() => startEdit(product)}>Edit</button><button className="remove-item" onClick={() => removeProduct(product._id)} aria-label={`Remove ${product.name}`}>×</button></div>)}</div> : <div className="empty-inline">{isAdmin ? "No seller listings are available yet." : "Your first listing starts here ✳"}</div>}</section></div>}
      {tab === "sellers" && <DataTable title="Seller applications" subtitle="Review independent shops joining the marketplace." columns={["Shop", "Seller", "Email", "Status", "Joined", ""]} rows={data.sellers.map((seller) => [seller.storeName, seller.name, seller.email, <span className={`status-pill status-${seller.status}`}>{seller.status}</span>, new Date(seller.createdAt).toLocaleDateString(), seller.status === "pending" ? <span className="table-actions"><button onClick={() => updateSeller(seller._id, "approved")}>Approve</button><button onClick={() => updateSeller(seller._id, "rejected")}>Reject</button></span> : <span />])} />}
      {tab === "customers" && <DataTable title="Customer accounts" subtitle="All registered customers. Disable or restore access." columns={["Name", "Email", "Joined", "Account", ""]} rows={data.users.filter((entry) => entry.role === "customer").map((customer) => [customer.name, customer.email, new Date(customer.createdAt).toLocaleDateString(), <span className={`status-pill ${customer.active === false ? "status-rejected" : "status-approved"}`}>{customer.active === false ? "disabled" : "active"}</span>, <button className="table-button" onClick={() => toggleCustomer(customer)}>{customer.active === false ? "Enable" : "Disable"}</button>])} />}
      {tab === "categories" && <section className="dashboard-card category-manager"><div className="dashboard-heading"><div><span className="eyebrow">A GOOD PLACE TO START</span><h2>Categories</h2></div></div><form className="category-add" onSubmit={saveCategory}><input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="New category name" required /><button className="button button-dark" type="submit">Add category ↗</button></form><div className="category-manage-list">{data.categories.map((item) => <div key={item._id}><span>{item.icon || "✳"} {item.name}</span><button className="remove-item" onClick={() => removeCategory(item._id)} aria-label={`Remove ${item.name}`}>×</button></div>)}</div></section>}
      {tab === "orders" && <div className="dashboard-card"><div className="dashboard-heading"><div><span className="eyebrow">FULFILLMENT</span><h2>Orders <small>{data.orders.length}</small></h2></div></div>{data.orders.length ? <div className="order-list">{data.orders.map((order) => <article className="order-card" key={order._id}><div className="order-card-top"><strong>Order {order._id.slice(-7).toUpperCase()}</strong><span className={`status-pill status-${order.status}`}>{order.status}</span></div><p>{order.items.map((item) => `${item.quantity} × ${item.name}`).join(" · ")}</p><div className="order-card-bottom"><span>{order.customer?.name || "Customer"} · {new Date(order.createdAt).toLocaleDateString()}</span><strong>{money(order.total)}</strong>{order.status !== "delivered" && order.status !== "cancelled" && <select aria-label={`Update order ${order._id} status`} value={order.status} onChange={(event) => changeOrderStatus(order, event.target.value)}><option value="placed">Placed</option><option value="processing">Processing</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option><option value="cancelled">Cancelled</option></select>}</div></article>)}</div> : <div className="empty-inline">Orders will appear here when shoppers check out.</div>}</div>}
    </>}</main>;
}

function DataTable({ title, subtitle, columns, rows }) {
  return <section className="dashboard-card table-card"><div className="dashboard-heading"><div><span className="eyebrow">MARKETPLACE MANAGEMENT</span><h2>{title}</h2><p>{subtitle}</p></div></div>{rows.length ? <div className="table-scroll"><table><thead><tr>{columns.map((column, index) => <th key={`${column}-${index}`}>{column}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div> : <div className="empty-inline">Nothing to review right now.</div>}</section>;
}

export default App;
