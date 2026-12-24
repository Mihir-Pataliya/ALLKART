import { money } from "../../utils/formatters";
import Icon from "../../components/Icon";

function ProductCard({ product, onSelect, onAdd, onToggleWishlist, isWishlisted, onStore }) {
  const discount = product.compareAtPrice > product.price
    ? Math.round((1 - product.price / product.compareAtPrice) * 100)
    : 0;

  return (
    <article className="product-card">
      <button className="product-image" onClick={onSelect} aria-label={`View ${product.name}`}>
        <img src={product.image} alt={product.name} loading="lazy" />
        {(discount > 0 || product.badge) && <span className="product-badge">{discount ? `${discount}% off` : product.badge}</span>}
      </button>
      <button
        className={`wishlist-toggle${isWishlisted ? " is-active" : ""}`}
        onClick={onToggleWishlist}
        aria-label={`${isWishlisted ? "Remove from" : "Add to"} wishlist: ${product.name}`}
        aria-pressed={isWishlisted}
      ><Icon name="heart" size={18} /></button>
      <div className="product-meta">
        <span>{product.category}</span>
        <span className="rating-small">★ {product.rating ? Number(product.rating).toFixed(1) : "New"}</span>
      </div>
      <button className="product-name" onClick={onSelect}>{product.name}</button>
      <div className="product-price-row">
        <div className="product-price">
          {money(product.price)} {product.compareAtPrice > product.price && <del>{money(product.compareAtPrice)}</del>}
        </div>
        <button className="quick-add" onClick={onAdd} disabled={!product.stock} aria-label={`Add ${product.name} to cart`}>
          <Icon name="bag" size={18} />
        </button>
      </div>
      <button className="product-seller" onClick={() => onStore(product.seller?.storeName)}>{product.seller?.storeName || "Independent seller"}</button>
    </article>
  );
}

export default ProductCard;
