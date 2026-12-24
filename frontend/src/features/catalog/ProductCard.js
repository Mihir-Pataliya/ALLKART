import { money } from "../../utils/formatters";

function ProductCard({ product, onSelect, onAdd }) {
  return (
    <article className="product-card">
      <button className="product-image" onClick={onSelect} aria-label={`View ${product.name}`}>
        <img src={product.image} alt={product.name} loading="lazy" />
        {product.badge && <span className="product-badge">{product.badge}</span>}
        <span
          className="quick-add"
          onClick={(event) => { event.stopPropagation(); onAdd(); }}
          role="button"
          tabIndex="0"
          onKeyDown={(event) => { if (event.key === "Enter") onAdd(); }}
        >+ <span>Add to bag</span></span>
      </button>
      <div className="product-meta">
        <span>{product.category}</span>
        <span className="rating-small">★ {product.rating || "New"}</span>
      </div>
      <button className="product-name" onClick={onSelect}>{product.name}</button>
      <div className="product-price">
        {money(product.price)} {product.compareAtPrice > product.price && <del>{money(product.compareAtPrice)}</del>}
      </div>
      <div className="product-seller">by {product.seller?.storeName || "Independent seller"}</div>
    </article>
  );
}

export default ProductCard;
