// Header.jsx - Main site header with navigation, search, and cart
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/authContext";
import { FiShoppingCart, FiUser } from "react-icons/fi";
import { BsRobot } from "react-icons/bs";
import './Header.css'
import useCartStore from '../store/cartStore.js';
import logo from '../assets/estorelogo.png';
import SearchBar from "../pages/search/SearchBar.jsx";


export default function Header() {
  // Get auth state from context
  const { user, loading: authLoading } = useAuth();
  // Get cart data from store
  const { cart, fetchCart, clearCart } = useCartStore();
  const navigate = useNavigate();
  // Track cart item count for badge
  const [cartItemCount, setCartItemCount] = useState(0);

  // Fetch cart only after auth is resolved and the user is signed in.
  useEffect(() => {
    if (!authLoading && user) {
      fetchCart();
      return;
    }

    if (!authLoading && !user) {
      clearCart();
    }
  }, [authLoading, user, fetchCart, clearCart]);

  // Update cart badge when cart changes
  useEffect(() => {
    if (cart && cart.items) {
      setCartItemCount(cart.items.length || 0);
    };
  }, [cart]);


  return (
    <>
      <header className="site-header">
        <div className="site-header__inner">
          {/* Logo */}
          <Link to="/" className="site-header__brand">
            <img src={logo} alt="E-Store" className="site-header__logo" />
          </Link>

          {/* Search Bar */}
          <SearchBar />

          {/* Desktop Navigation */}
          <nav className="site-header__nav site-header__nav--desktop">
            <Link to="/agents" className="site-header__nav-link"><BsRobot size={22} /><span>AI</span></Link>
          </nav>

          {/* Right Actions - Cart and Profile */}
          <div className="site-header__actions">
            {/* Cart button with item count badge */}
            <button type="button" className="site-header__action" onClick={() => navigate('/cart')} aria-label="Cart">
              <FiShoppingCart />
              <span className="site-header__cart-badge">{cartItemCount}</span>
            </button>

            {/* Show profile or login based on auth state */}
            {user ? (
              <Link to="/profile" className="site-header__action" aria-label="Profile">
                <FiUser />
                <span className="site-header__user-name">{user?.name}</span>
              </Link>
            ) : (
              <Link to="/login" className="site-header__action">Sign In</Link>
            )}
          </div>
        </div>
      </header>

      <nav className="site-header__mobile-nav" aria-label="Mobile navigation">
        <Link to="/agents" className="site-header__mobile-nav-link">
          <BsRobot aria-hidden="true" />
          <span>AI</span>
        </Link>
        <Link
          to="/cart"
          className="site-header__mobile-nav-link"
          aria-label={`Cart, ${cartItemCount} items`}
        >
          <span className="site-header__mobile-nav-icon">
            <FiShoppingCart aria-hidden="true" />
            <span className="site-header__cart-badge">{cartItemCount}</span>
          </span>
          <span>Cart</span>
        </Link>
        {user ? (
          <Link to="/profile" className="site-header__mobile-nav-link">
            <FiUser aria-hidden="true" />
            <span>Profile</span>
          </Link>
        ) : (
          <Link to="/login" className="site-header__mobile-nav-link">
            <FiUser aria-hidden="true" />
            <span>Sign In</span>
          </Link>
        )}
      </nav>
    </>
  );
}