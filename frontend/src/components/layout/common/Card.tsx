import "./Card.css";

interface CardProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}

function Card({ children, title, subtitle, actions, className = "" }: CardProps) {
  return (
    <section className={`card ${className}`.trim()}>
      {(title || actions || subtitle) && (
        <div className="card-header">
          <div className="card-header-text">
            {title && <h3>{title}</h3>}
            {subtitle && <p className="card-subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="card-actions">{actions}</div>}
        </div>
      )}

      <div className="card-content">{children}</div>
    </section>
  );
}

export default Card;
