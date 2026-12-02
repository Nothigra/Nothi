import { CreatorServices } from './v2/ServicesPages';
import { isMockMode as isMockModeCP } from '../lib/supabase';
import { useState, useRef, useEffect, useCallback } from 'react';
import { shrinkImage } from '../utils/mediaHelpers';
import { createPortal } from 'react-dom';
import { useParams, Link, useNavigate, useBlocker } from 'react-router';
import { Star, CheckCircle2, LayoutDashboard, Edit2, Camera, Upload, Check, X, GripVertical, Plus, Settings, Eye, EyeOff, Loader2, ArrowLeft, UserPlus, Flag, Palette } from 'lucide-react';
import ProductCard from '../components/product/ProductCard';
import PortalWhen from '../components/common/PortalWhen';
import BackgroundCustomizer from '../components/common/BackgroundCustomizer';
import ReportModal from '../components/common/ReportModal';
import { useAuth } from '../context/AuthContext';
import { MOCK_PRODUCTS } from '../lib/seed';
import * as accountStore from '../lib/accountStore';
import { getCreatorProfile } from '../api/creatorApi';
import { getProductsByCreator } from '../api/productApi';
import AvatarFrame from '../components/common/AvatarFrame';
import BadgeIcon from '../components/common/BadgeIcon';
import BrandedLoader from '../components/common/BrandedLoader';
import { supabase, withTimeoutSafety, invokeFunction } from '../lib/supabase';
import { BADGE_CATALOG, fetchGamificationState } from '../api/gamificationApi';
import { RARITIES, gradeFor } from '../lib/badgeArt';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import { useTranslation } from 'react-i18next';
import { getLocalizedString } from '../utils/i18nHelpers';
import './CreatorProfilePage.css';

import ProBadge from '../components/common/ProBadge';
import Checkbox from '../components/ui/Checkbox';
import { usePageTitle } from '../lib/pageTitle';
import useS from '../lib/useS';
import { notify } from '../components/common/ConfirmHost';
import SocialIcon from '../components/common/SocialIcon';
import { SOCIAL_PLATFORMS, MAX_SOCIAL_LINKS, normalizeUrl, detectPlatform, cleanLinks } from '../lib/socialLinks';
import tx from '../lib/tx';
import EmptyState from '../components/common/EmptyState';
export default function CreatorProfilePage() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { user, profile, updateProfile, isMockMode, followCreator, unfollowCreator, markCreatorViewed, isLoading: isAuthLoading } = useAuth();
  const { t, i18n } = useTranslation();
  const sv = useS();
  const baseLang = (i18n.language || 'en').split('-')[0];

  const [creator, setCreator] = useState(null);
  const [creatorProducts, setCreatorProducts] = useState([]);
  const [gamificationState, setGamificationState] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoaderExiting, setIsLoaderExiting] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  // The edit-mode action panel becomes position:fixed at <=1200px (see CSS) —
  // portal it on mobile/tablet so it can escape Layout's page-transition
  // stacking context and correctly sit above the floating bottom nav.

  useEffect(() => {
    let isMounted = true;
    async function load() {
      if (isAuthLoading) return;
      setIsLoading(true);
      setIsLoaderExiting(false);
      
      const data = await getCreatorProfile(username, isMockMode);
      if (!isMounted) return;
      
      setCreator(data);
      if (data) {
        const prods = await getProductsByCreator(data.id, isMockMode);
        if (isMounted) {
          setCreatorProducts(prods);
        }
      }
      
      if (isMounted) {
        setIsLoaderExiting(true);
        setTimeout(() => {
          if (isMounted) {
            setIsLoading(false);
          }
        }, 300); // Wait for the fade-out animation
      }

      // Fetch gamification state non-blockingly afterwards (only used for edit mode inventory)
      fetchGamificationState().then(gState => {
        if (isMounted) {
          setGamificationState(gState);
        }
      });
    }
    load();
    return () => { isMounted = false; };
  }, [username, isMockMode, isAuthLoading]);

  useEffect(() => {
    if (creator && user && creator.id !== user.id && profile?.following?.find(f => f.creatorId === creator.id)) {
      markCreatorViewed(creator.id);
    }
  }, [creator?.id, user?.id]); // run once when creator loads

  const isOwner = !!(profile && creator && profile.id === creator.id);

  const initialSettings = creator?.shop_settings || { bg_color: 'var(--color-bg)', card_radius: '16px', shadow_intensity: '0.05', links: [], show_featured: false };

  const [shopSettings, setShopSettings] = useState(initialSettings);
  const [isEditing, setIsEditing] = useState(false);
  const [activeEditSection, setActiveEditSection] = useState(null); // 'bio', 'links', 'featured'
  const [isSaving, setIsSaving] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  
  const [shopNameStatus, setShopNameStatus] = useState('idle');
  const nameDebounceRef = useRef(null);

  const checkShopName = useCallback((value) => {
    if (!value || value.length < 3) {
      setShopNameStatus('idle');
      return;
    }
    setShopNameStatus('checking');
    if (nameDebounceRef.current) clearTimeout(nameDebounceRef.current);
    nameDebounceRef.current = setTimeout(() => {
      const taken = accountStore.isShopNameTaken(value, creator?.id);
      setShopNameStatus(taken ? 'taken' : 'available');
    }, 400);
  }, [creator?.id]);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const [appearanceTab, setAppearanceTab] = useState('appearance');
  const [expandedAppearanceSection, setExpandedAppearanceSection] = useState(null);
  const [initialModalSettings, setInitialModalSettings] = useState(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [pendingUploads, setPendingUploads] = useState({ banner: null, avatar: null });

  const openEditSection = (section) => {
    setInitialModalSettings(JSON.parse(JSON.stringify(shopSettings)));
    setActiveEditSection(section);
  };

  const closeEditSection = () => {
    if (JSON.stringify(shopSettings) !== JSON.stringify(initialModalSettings)) {
      setShowDiscardConfirm(true);
    } else {
      setActiveEditSection(null);
    }
  };

  const handleDiscardChanges = () => {
    if (blocker.state === 'blocked') {
      if (initialSettings) setShopSettings(initialSettings);
      setShowDiscardConfirm(false);
      setPendingUploads({ banner: null, avatar: null });
      blocker.proceed();
    } else {
      if (initialModalSettings) setShopSettings(initialModalSettings);
      setShowDiscardConfirm(false);
      setActiveEditSection(null);
      setPendingUploads({ banner: null, avatar: null });
    }
  };

  const handleContinueEditing = () => {
    setShowDiscardConfirm(false);
    if (blocker.state === 'blocked') {
      blocker.reset();
    }
  };

  // Drag & Drop State for Products
  const [orderedProducts, setOrderedProducts] = useState(creatorProducts);
  
  useEffect(() => {
    setOrderedProducts(creatorProducts);
  }, [creatorProducts]);

  const [draggedIdx, setDraggedIdx] = useState(null);
  const [isDraggingOverFeatured, setIsDraggingOverFeatured] = useState(false);

  // Draggable Modal State
  const [modalPos, setModalPos] = useState({ x: 0, y: 0 });
  const dragStart = useRef(null);

  const bannerInputRef = useRef(null);
  const avatarInputRef = useRef(null);

  const headerBg = shopSettings.header_bg || (shopSettings.bg_color ? { type: 'solid', solid: { color: shopSettings.bg_color } } : null);

  const getCardStyles = (settings, isEditMode) => {
    // no custom card look: the plain marketplace card
    if (!settings.card_bg && !settings.card_radius && !(settings.card_shadow?.preset && settings.card_shadow.preset !== 'none') && !settings.card_typography) {
      return isEditMode ? { pointerEvents: 'none' } : undefined;
    }
    const bg = settings.card_bg || { type: 'solid', solid: { color: 'var(--color-bg-card)' } };
    const radius = settings.card_radius || '16px';
    const shadow = settings.card_shadow?.preset || 'none';
    
    let boxShadow = 'none';
    if (shadow !== 'none') {
      if (shadow === 'soft') boxShadow = '0 4px 12px rgba(0,0,0,0.05)';
      else if (shadow === 'strong') boxShadow = '0 20px 40px rgba(0,0,0,0.15)';
      else boxShadow = '0 10px 30px rgba(0,0,0,0.08)';
    }

    return {
      borderRadius: radius,
      boxShadow: boxShadow,
      border: shadow === 'none' ? '1px solid var(--color-border)' : '1px solid transparent',
      background: bg.type === 'gradient' && bg.gradient 
         ? `linear-gradient(${bg.gradient.angle}deg, ${bg.gradient.colorA}, ${bg.gradient.colorB})` 
         : (bg.solid?.color || 'var(--color-bg-card)'),
      pointerEvents: isEditMode ? 'none' : 'auto',
      '--card-title-color': settings.card_typography?.title,
      '--card-price-color': settings.card_typography?.price,
      '--card-desc-color': settings.card_typography?.description,
    };
  };

  const hasGlobalUnsavedChanges = () => {
    if (!initialSettings) return false;
    return JSON.stringify(shopSettings) !== JSON.stringify(initialSettings);
  };

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isEditing && hasGlobalUnsavedChanges() && currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (blocker.state === "blocked") {
      setShowDiscardConfirm(true);
    }
  }, [blocker.state]);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (isEditing && hasGlobalUnsavedChanges()) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isEditing, shopSettings, initialSettings]);

  const hasUnsavedChanges = (tab) => {
    if (!initialModalSettings) return false;
    const str = (val) => JSON.stringify(val);
    
    if (tab === 'appearance') {
      return str(shopSettings.shop_bg) !== str(initialModalSettings.shop_bg) ||
             str(shopSettings.header_bg) !== str(initialModalSettings.header_bg) ||
             str(shopSettings.banner_bg) !== str(initialModalSettings.banner_bg) ||
             shopSettings.accent_color !== initialModalSettings.accent_color;
    }
    if (tab === 'cards') {
      return str(shopSettings.card_bg) !== str(initialModalSettings.card_bg) ||
             shopSettings.card_radius !== initialModalSettings.card_radius ||
             str(shopSettings.card_shadow) !== str(initialModalSettings.card_shadow) ||
             str(shopSettings.card_typography) !== str(initialModalSettings.card_typography);
    }
    if (tab === 'header') {
      return str(shopSettings.profile_frame) !== str(initialModalSettings.profile_frame) ||
             str(shopSettings.displayed_badges) !== str(initialModalSettings.displayed_badges) ||
             shopSettings.show_tier !== initialModalSettings.show_tier;
    }
    return false;
  };

  useEffect(() => {
    setShopSettings(creator?.shop_settings || { bg_color: 'var(--color-bg)', card_radius: '16px', shadow_intensity: '0.05', links: [] });
    setOrderedProducts(creatorProducts);
  }, [creator?.id]);

  usePageTitle(creator ? `@${creator.username}` : null);

  if (isLoading) {
    return <BrandedLoader isExiting={isLoaderExiting} />;
  }

  if (!creator) {
    return (
      <div className="container py-3xl" style={{ maxWidth: 640 }}>
        <EmptyState title={tx('Creator not found')} text={tx('This shop does not exist or has changed its name.')} action={tx('Explore Creators')} to="/best-sellers" />
      </div>
    );
  }

  const saveEditSection = () => {
    if (activeEditSection === 'bio' && (shopNameStatus === 'taken' || shopNameStatus === 'checking')) return;
    // Local draft only: close the modal
    setActiveEditSection(null);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      if (isOwner) {
        // Only valid web links are saved (empty rows and junk are dropped)
        let finalSettings = { ...shopSettings, links: cleanLinks(shopSettings.links).map(({ platform, url }) => ({ platform, url })) };

        const uploadImage = async (original, folder) => {
          // Small copies: 512px for the profile photo, 1920px for the banner
          const file = await shrinkImage(original, folder === 'avatars' ? 512 : 1920);
          let safeType = file.type || 'image/jpeg';
          if (!['image/jpeg', 'image/png', 'image/webp'].includes(safeType)) {
            safeType = 'image/jpeg';
          }
          const data = await invokeFunction('generate-upload-url', {
            folder, 
            filename: file.name || 'upload.jpg', 
            contentType: safeType,
            fileSize: file.size
          });

          const { uploadUrl, publicUrl } = data;
          
          const uploadRes = await fetch(uploadUrl, {
            method: 'PUT',
            body: file,
            headers: {
              'Content-Type': safeType,
              'Content-Length': file.size.toString()
            }
          });
          
          if (!uploadRes.ok) {
            const errText = await uploadRes.text();
            console.error("S3 Upload error:", errText);
            throw new Error('Upload to storage failed');
          }
          return publicUrl;
        };

        let profileUpdates = { shop_settings: finalSettings };
        
        if (pendingUploads.banner) {
          finalSettings.banner_url = await uploadImage(pendingUploads.banner, 'product-images');
        }
        if (pendingUploads.avatar) {
          finalSettings.profile_image_url = await uploadImage(pendingUploads.avatar, 'avatars');
          profileUpdates.avatar_url = finalSettings.profile_image_url;
        }

        await updateProfile(profileUpdates);
        setCreator(prev => ({ 
          ...prev, 
          shop_settings: finalSettings,
          ...(profileUpdates.avatar_url ? { avatar_url: profileUpdates.avatar_url } : {})
        }));

        setPendingUploads({ banner: null, avatar: null });
        setShopSettings(finalSettings);
      }
    } catch (err) {
      console.error(err);
      notify("Failed to save changes: " + err.message);
      // Revert to initial settings on error so we don't render broken blob previews
      if (initialSettings) setShopSettings(initialSettings);
      setPendingUploads({ banner: null, avatar: null });
    } finally {
      setIsSaving(false);
      setIsEditing(false);
      setActiveEditSection(null);
    }
  };

  const cancelEdit = () => {
    if (initialSettings) setShopSettings(initialSettings);
    setOrderedProducts(creatorProducts);
    setIsEditing(false);
    setActiveEditSection(null);
    setInitialModalSettings(null);
    setModalPos({ x: 0, y: 0 });
    setPendingUploads({ banner: null, avatar: null });
  };

  const handleImageUpload = (e, type) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const imageUrl = URL.createObjectURL(file);
    setPendingUploads(prev => ({ ...prev, [type]: file }));
    if (type === 'banner') {
      setShopSettings(prev => ({ ...prev, banner_url: imageUrl }));
    } else {
      setShopSettings(prev => ({ ...prev, profile_image_url: imageUrl }));
    }
  };

  const handleDragStart = (e, index) => {
    setDraggedIdx(index);
    e.dataTransfer.effectAllowed = 'move';
    setTimeout(() => {
      if (e.target) e.target.style.opacity = '0.5';
    }, 0);
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === index) return;
    const items = [...orderedProducts];
    const draggedItem = items[draggedIdx];
    items.splice(draggedIdx, 1);
    items.splice(index, 0, draggedItem);
    setOrderedProducts(items);
    setDraggedIdx(index);
  };

  const handleDragEnd = (e) => {
    if (e.target) e.target.style.opacity = '1';
    setDraggedIdx(null);
  };

  const handlePointerDown = (e) => {
    e.target.setPointerCapture(e.pointerId);
    dragStart.current = {
      startX: e.clientX - modalPos.x,
      startY: e.clientY - modalPos.y,
      id: e.pointerId
    };
  };

  const handlePointerMove = (e) => {
    if (!dragStart.current || dragStart.current.id !== e.pointerId) return;
    // Keep the panel inside the screen while it is dragged
    const card = e.currentTarget.closest('.creator-modal-card');
    const w = card?.offsetWidth || 400;
    const h = card?.offsetHeight || 400;
    const maxX = Math.max(0, (window.innerWidth - w) / 2 - 8);
    const maxY = Math.max(0, (window.innerHeight - h) / 2 - 8);
    const clamp = (v, m) => Math.min(m, Math.max(-m, v));
    setModalPos({
      x: clamp(e.clientX - dragStart.current.startX, maxX),
      y: clamp(e.clientY - dragStart.current.startY, maxY)
    });
  };

  const handlePointerUp = (e) => {
    if (dragStart.current && dragStart.current.id === e.pointerId) {
      try { e.target.releasePointerCapture(e.pointerId); } catch(err) {}
      dragStart.current = null;
    }
  };

  const shopBg = shopSettings.shop_bg || { type: 'solid', solid: { color: 'var(--color-bg)' } };

  const customStyles = {
    // A shop without its own colour shows the site's background (gradients and dots) through
    backgroundColor: shopBg.type === 'solid' ? (shopBg.solid.color === 'var(--color-bg)' ? 'transparent' : shopBg.solid.color) : 'var(--color-bg)',
    backgroundImage: shopBg.type === 'gradient' ? `linear-gradient(${shopBg.gradient.angle}deg, ${shopBg.gradient.colorA}, ${shopBg.gradient.colorB})` : 'none',
    '--edit-bar-height': '60px',
    minHeight: '100vh',
    paddingBottom: '64px'
  };

  if (shopSettings.accent_color && shopSettings.accent_color !== 'var(--color-accent)') {
    customStyles['--color-accent'] = shopSettings.accent_color;
  }

  return (
    <div className={`creator-profile-page ${isEditing ? 'edit-mode-active' : ''}`} style={customStyles}>
      
      {!isEditing && (
        <button 
          onClick={() => navigate(-1)} 
          className="btn btn-icon" 
          style={{ 
            position: 'absolute', 
            top: '24px', 
            left: '24px', 
            zIndex: 50, 
            background: 'var(--color-bg-card)', 
            color: 'var(--color-text-primary)',
            border: '1px solid var(--color-border)',
            boxShadow: 'var(--shadow-md)',
            borderRadius: 'var(--radius-full)'
          }}
          aria-label={tx('Go back')}
        >
          <ArrowLeft size={20} />
        </button>
      )}


      {showDiscardConfirm && createPortal(
        <div className="creator-modal-overlay" style={{ zIndex: 20000, pointerEvents: 'auto', backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
          <div className="creator-modal-card p-xl flex flex-col items-center text-center" style={{ maxWidth: '320px' }}>
            <h3 className="text-lg font-bold mb-sm">{tx('Unsaved Changes')}</h3>
            <p className="text-secondary text-sm mb-lg">{tx('You have unsaved modifications that will be lost if you leave now.')}</p>
            <div className="flex flex-col gap-sm w-full">
              <button className="btn btn-primary" onClick={handleContinueEditing}>{tx('Continue Editing')}</button>
              <button className="btn btn-outline border-border text-red-500 hover:bg-red-500 hover:text-white" onClick={handleDiscardChanges}>{tx('Discard Changes')}</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {activeEditSection && createPortal(
        <div className="creator-modal-overlay" style={{ zIndex: 10010 }}>
          <div className="creator-modal-card" style={{ maxWidth: '400px', transform: `translate(${modalPos.x}px, ${modalPos.y}px)` }}>
            <div 
              className="creator-modal-header"
              style={{ cursor: 'grab' }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              <h3 className="creator-modal-title pointer-events-none">
                {activeEditSection === 'bio' && 'Edit Bio'}
                {activeEditSection === 'links' && 'Edit Links'}
                {activeEditSection === 'featured' && 'Featured Products'}
                {activeEditSection === 'appearance' && 'Customize Appearance'}
              </h3>
              <button className="creator-modal-close" onClick={closeEditSection}>
                <X size={20} />
              </button>
            </div>
            
            <div className="creator-modal-body">
              {activeEditSection === 'bio' && (
                <div className="flex flex-col gap-md">
                  <div className="creator-form-group">
                    <Input
                      label={tx('Shop Name')}
                      maxLength={30}
                      value={shopSettings.name !== undefined ? shopSettings.name : (creator.name || creator.username)}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[<>]/g, '');
                        setShopSettings(prev => ({...prev, name: val}));
                        checkShopName(val);
                      }}
                      placeholder={tx('My Awesome Shop')}
                      size="lg"
                    />
                    <div className="mt-xs text-sm flex items-center h-5">
                      {shopNameStatus === 'checking' && <span className="text-secondary flex items-center gap-xs"><Loader2 size={14} className="spin" /> {tx('Checking availability...')}</span>}
                      {shopNameStatus === 'available' && <span className="text-green-500 flex items-center gap-xs"><CheckCircle2 size={14} /> {tx('Shop name is available!')}</span>}
                      {shopNameStatus === 'taken' && <span className="text-red-500 flex items-center gap-xs"><X size={14} /> {tx('Shop name is already taken')}</span>}
                    </div>
                  </div>
                  <div className="creator-form-group">
                    <Textarea
                      label={tx('Bio')}
                      minRows={4}
                      value={shopSettings.bio !== undefined ? shopSettings.bio : (creator.bio || '')}
                      onChange={(e) => setShopSettings(prev => ({...prev, bio: e.target.value}))}
                      placeholder={tx('Write your bio...')}
                    />
                  </div>
                </div>
              )}
              {activeEditSection === 'links' && (
                <div className="creator-form-group">
                  <label className="creator-form-label">{tx('Social links')}</label>
                  <p className="text-sm text-secondary mb-sm">{tx('Paste your profile links — TikTok, YouTube, Instagram, X, Discord… The logo is picked automatically.')}</p>
                  <div className="social-edit-list">
                    {(shopSettings.links || []).map((link, i) => {
                      const valid = !link.url || normalizeUrl(link.url);
                      const updateLink = (patch) => setShopSettings(prev => {
                        const next = [...(prev.links || [])];
                        next[i] = { ...next[i], ...patch };
                        return { ...prev, links: next };
                      });
                      return (
                        <div key={i} className="social-edit-row">
                          <span className="social-edit-icon"><SocialIcon platform={link.platform || detectPlatform(normalizeUrl(link.url) || '')} size={16} /></span>
                          <select
                            className="social-edit-select"
                            value={link.platform || 'website'}
                            onChange={(e) => updateLink({ platform: e.target.value })}
                            aria-label="Platform"
                          >
                            {SOCIAL_PLATFORMS.map(pl => <option key={pl.id} value={pl.id}>{pl.label}</option>)}
                          </select>
                          <input
                            className={`social-edit-url ${valid ? '' : 'is-invalid'}`}
                            value={link.url || ''}
                            placeholder="https://tiktok.com/@you"
                            inputMode="url"
                            onChange={(e) => {
                              const url = e.target.value;
                              const norm = normalizeUrl(url);
                              const auto = norm ? detectPlatform(norm) : null;
                              updateLink({ url, ...(auto && auto !== 'website' ? { platform: auto } : {}) });
                            }}
                          />
                          <button
                            type="button"
                            className="social-edit-remove"
                            aria-label={tx('Remove link')}
                            onClick={() => setShopSettings(prev => ({ ...prev, links: (prev.links || []).filter((_, j) => j !== i) }))}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      );
                    })}
                    {(shopSettings.links || []).length < MAX_SOCIAL_LINKS && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm w-full flex-center gap-xs mt-xs"
                        onClick={() => setShopSettings(prev => ({ ...prev, links: [...(prev.links || []), { platform: 'tiktok', url: '' }] }))}
                      >
                        <Plus size={14} /> {tx('Add a link')}
                      </button>
                    )}
                  </div>
                </div>
              )}
              {activeEditSection === 'featured' && (
                <div className="creator-form-group">
                  <label className="creator-form-label">{tx('Select Products')}</label>
                  <p className="text-sm text-secondary">{tx('Select which products to pin to the top of your shop.')}</p>
                    <div className="mt-md flex flex-col gap-sm" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                      {orderedProducts.map(p => {
                        const isFeatured = (shopSettings.featured_products || []).includes(p.id);
                        return (
                          <Checkbox
                            key={p.id}
                            className="featured-product-option p-sm border border-border rounded-lg hover:bg-bg-secondary"
                            checked={isFeatured}
                            onChange={() => {
                              const newFeatured = isFeatured 
                                ? (shopSettings.featured_products || []).filter(id => id !== p.id)
                                : [...(shopSettings.featured_products || []), p.id];
                              setShopSettings(prev => ({ ...prev, featured_products: newFeatured }));
                            }}
                            label={
                              <span className="flex items-center gap-sm min-w-0">
                                <img src={p.images?.[0]} className="w-12 h-12 object-cover rounded" alt="" />
                                <span className="font-medium text-sm truncate">{getLocalizedString(p.title, baseLang)}</span>
                              </span>
                            }
                          />
                        );
                      })}
                    </div>
                </div>
              )}
              {activeEditSection === 'appearance' && (
                <div className="flex flex-col h-full overflow-hidden">
                  <div className="tab-nav-container">
                    {['appearance', 'cards', 'header'].map((tab) => {
                      const labels = { appearance: 'Appearance', cards: 'Cards', header: 'Header Card' };
                      return (
                        <button 
                          key={tab}
                          className={`tab-nav-btn ${appearanceTab === tab ? 'active' : ''}`}
                          onClick={() => setAppearanceTab(tab)}
                        >
                          {labels[tab]}
                          {hasUnsavedChanges(tab) && <span className="unsaved-dot" title={tx('Unsaved Changes')}></span>}
                        </button>
                      );
                    })}
                    <div 
                      className="tab-active-indicator" 
                      style={{ left: `${['appearance', 'cards', 'header'].indexOf(appearanceTab) * 33.333}%`, width: '33.333%' }}
                    ></div>
                  </div>

                  <div className="tab-content-container flex-1 overflow-y-auto pb-xl">
                    {appearanceTab === 'appearance' && (
                      <div className="tab-content-panel flex flex-col gap-sm">
                        <div className={`appearance-accordion-container ${expandedAppearanceSection === 'shop_bg' ? 'active' : ''}`}>
                          <button 
                            className="appearance-accordion-header"
                            onClick={() => setExpandedAppearanceSection(expandedAppearanceSection === 'shop_bg' ? null : 'shop_bg')}
                          >
                            <span className="appearance-accordion-title">{tx('Shop Background')}</span>
                            <span className="appearance-accordion-arrow">▼</span>
                          </button>
                          <div className={`accordion-wrapper ${expandedAppearanceSection === 'shop_bg' ? 'expanded' : ''}`}>
                            <div className="accordion-inner">
                              <div className="appearance-accordion-body accordion-content mt-md">
                                <BackgroundCustomizer 
                                  value={shopSettings.shop_bg || { type: 'solid', solid: { color: 'var(--color-bg)' } }}
                                  onChange={(newBg) => setShopSettings(prev => ({...prev, shop_bg: newBg}))}
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className={`appearance-accordion-container ${expandedAppearanceSection === 'header_bg' ? 'active' : ''}`}>
                          <button 
                            className="appearance-accordion-header"
                            onClick={() => setExpandedAppearanceSection(expandedAppearanceSection === 'header_bg' ? null : 'header_bg')}
                          >
                            <span className="appearance-accordion-title">{tx('Header Card Background')}</span>
                            <span className="appearance-accordion-arrow">▼</span>
                          </button>
                          <div className={`accordion-wrapper ${expandedAppearanceSection === 'header_bg' ? 'expanded' : ''}`}>
                            <div className="accordion-inner">
                              <div className="appearance-accordion-body accordion-content mt-md">
                                <BackgroundCustomizer 
                                  value={headerBg}
                                  onChange={(newBg) => setShopSettings(prev => ({...prev, header_bg: newBg, bg_color: undefined}))}
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className={`appearance-accordion-container ${expandedAppearanceSection === 'banner_bg' ? 'active' : ''}`}>
                          <button 
                            className="appearance-accordion-header"
                            onClick={() => setExpandedAppearanceSection(expandedAppearanceSection === 'banner_bg' ? null : 'banner_bg')}
                          >
                            <span className="appearance-accordion-title">{tx('Cover Banner Background')}</span>
                            <span className="appearance-accordion-arrow">▼</span>
                          </button>
                          <div className={`accordion-wrapper ${expandedAppearanceSection === 'banner_bg' ? 'expanded' : ''}`}>
                            <div className="accordion-inner">
                              <div className="appearance-accordion-body accordion-content mt-md">
                                <BackgroundCustomizer 
                                  value={shopSettings.banner_bg || { type: 'solid', solid: { color: 'var(--color-bg-secondary)' } }}
                                  onChange={(newBg) => setShopSettings(prev => ({...prev, banner_bg: newBg}))}
                                />
                                <div className="flex justify-end mt-sm pt-sm border-t border-border">
                                  <button 
                                    className="text-xs text-accent font-semibold hover:underline"
                                    onClick={() => setShopSettings(prev => ({...prev, banner_bg: JSON.parse(JSON.stringify(prev.shop_bg || { type: 'solid', solid: { color: 'var(--color-bg)' } }))}))}
                                  >
                                    {tx('Use Shop Background')}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                        
                        <div className={`appearance-accordion-container ${expandedAppearanceSection === 'accent' ? 'active' : ''}`}>
                          <button 
                            className="appearance-accordion-header"
                            onClick={() => setExpandedAppearanceSection(expandedAppearanceSection === 'accent' ? null : 'accent')}
                          >
                            <span className="appearance-accordion-title">{tx('Accent Color')}</span>
                            <span className="appearance-accordion-arrow">▼</span>
                          </button>
                          <div className={`accordion-wrapper ${expandedAppearanceSection === 'accent' ? 'expanded' : ''}`}>
                            <div className="accordion-inner">
                              <div className="appearance-accordion-body accordion-content mt-md">
                                <div className="flex flex-wrap gap-md">
                                  {[
                                    { color: 'var(--color-accent)', name: 'Primary (Blue/Purple)' },
                                    { color: '#10B981', name: 'Green' },
                                    { color: '#F59E0B', name: 'Orange' },
                                    { color: '#EF4444', name: 'Red' }
                                  ].map(opt => (
                                    <button
                                      key={opt.color}
                                      onClick={() => setShopSettings(prev => ({...prev, accent_color: opt.color}))}
                                      className="w-10 h-10 rounded-full flex-center transition-transform hover:scale-110"
                                      style={{ backgroundColor: opt.color, border: (shopSettings.accent_color || 'var(--color-accent)') === opt.color ? '2px solid var(--color-text-primary)' : '2px solid transparent', outline: (shopSettings.accent_color || 'var(--color-accent)') === opt.color ? '2px solid var(--color-bg)' : 'none', outlineOffset: '-4px' }}
                                      title={opt.name}
                                    >
                                      {(shopSettings.accent_color || 'var(--color-accent)') === opt.color && <Check size={16} color="var(--color-bg)" />}
                                    </button>
                                  ))}
                                  
                                  <label className="w-10 h-10 rounded-full flex-center cursor-pointer transition-transform hover:scale-110 relative" title={tx('Custom Accent Color')} style={{ border: (shopSettings.accent_color?.startsWith('#') && !['#10B981', '#F59E0B', '#EF4444'].includes(shopSettings.accent_color.toUpperCase())) ? '2px solid var(--color-text-primary)' : '2px solid var(--color-border)' }}>
                                    <div className="w-full h-full rounded-full" style={{ background: 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)' }}></div>
                                    <input 
                                      type="color" 
                                      value={shopSettings.accent_color?.startsWith('#') ? shopSettings.accent_color : '#6366f1'} 
                                      onChange={(e) => setShopSettings(prev => ({...prev, accent_color: e.target.value}))} 
                                      className="absolute inset-0 opacity-0 cursor-pointer"
                                    />
                                    {(shopSettings.accent_color?.startsWith('#') && !['#10B981', '#F59E0B', '#EF4444'].includes(shopSettings.accent_color.toUpperCase())) && (
                                      <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-30 rounded-full pointer-events-none">
                                        <Check size={16} color="#fff" />
                                      </div>
                                    )}
                                  </label>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {appearanceTab === 'cards' && (
                      <div className="tab-content-panel flex flex-col gap-sm">
                        <div className={`appearance-accordion-container ${expandedAppearanceSection === 'card_bg' ? 'active' : ''}`}>
                          <button 
                            className="appearance-accordion-header"
                            onClick={() => setExpandedAppearanceSection(expandedAppearanceSection === 'card_bg' ? null : 'card_bg')}
                          >
                            <span className="appearance-accordion-title">{tx('Card Background')}</span>
                            <span className="appearance-accordion-arrow">▼</span>
                          </button>
                          <div className={`accordion-wrapper ${expandedAppearanceSection === 'card_bg' ? 'expanded' : ''}`}>
                            <div className="accordion-inner">
                              <div className="appearance-accordion-body accordion-content mt-md">
                                <BackgroundCustomizer 
                                  value={shopSettings.card_bg || { type: 'solid', solid: { color: 'var(--color-bg-card)' } }}
                                  onChange={(newBg) => setShopSettings(prev => ({...prev, card_bg: newBg}))}
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="creator-form-group mt-md px-md">
                          <label className="creator-form-label">{tx('Border Radius')}</label>
                          <div className="flex gap-md mt-sm">
                            {[
                              { value: '0px', label: 'Sharp', radius: '0px' },
                              { value: '8px', label: 'Medium', radius: '4px' },
                              { value: '16px', label: 'Rounded', radius: '8px' },
                              { value: '24px', label: 'Pill', radius: '16px' }
                            ].map(opt => (
                              <button
                                key={opt.value}
                                className={`preview-card-btn ${(shopSettings.card_radius || '16px') === opt.value ? 'active' : ''}`}
                                onClick={() => setShopSettings(prev => ({...prev, card_radius: opt.value}))}
                              >
                                <div className="preview-card-box" style={{ borderRadius: opt.radius }}></div>
                                <span className="preview-card-label">{opt.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="creator-form-group mt-xl px-md">
                          <label className="creator-form-label">{tx('Shadows (Presets)')}</label>
                          <div className="flex gap-md mt-sm">
                            {[
                              { value: 'none', label: 'None', shadow: 'none' },
                              { value: 'soft', label: 'Soft', shadow: '0 4px 12px rgba(0,0,0,0.08)' },
                              { value: 'medium', label: 'Medium', shadow: '0 8px 24px rgba(0,0,0,0.15)' },
                              { value: 'strong', label: 'Strong', shadow: '0 16px 40px rgba(0,0,0,0.25)' }
                            ].map(opt => (
                              <button
                                key={opt.value}
                                className={`preview-card-btn ${(shopSettings.card_shadow?.preset || 'none') === opt.value ? 'active' : ''}`}
                                onClick={() => setShopSettings(prev => ({...prev, card_shadow: { preset: opt.value }}))}
                              >
                                <div className="preview-card-box" style={{ borderRadius: '6px', boxShadow: opt.shadow, border: opt.value === 'none' ? '2px solid var(--color-border)' : '1px solid transparent' }}></div>
                                <span className="preview-card-label">{opt.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                        
                        <div className={`appearance-accordion-container mt-xl ${expandedAppearanceSection === 'typography' ? 'active' : ''}`}>
                          <button 
                            className="appearance-accordion-header"
                            onClick={() => setExpandedAppearanceSection(expandedAppearanceSection === 'typography' ? null : 'typography')}
                          >
                            <span className="appearance-accordion-title">{tx('Card Typography Colors')}</span>
                            <span className="appearance-accordion-arrow">▼</span>
                          </button>
                          <div className={`accordion-wrapper ${expandedAppearanceSection === 'typography' ? 'expanded' : ''}`}>
                            <div className="accordion-inner">
                              <div className="appearance-accordion-body accordion-content mt-md flex flex-col gap-md">
                                {['title', 'price', 'description'].map(key => (
                                  <div key={key} className="flex justify-between items-center">
                                    <span className="text-sm font-semibold capitalize">{key}</span>
                                    <label className="w-8 h-8 rounded-full flex-center cursor-pointer relative shadow-sm border border-border" style={{ backgroundColor: shopSettings.card_typography?.[key] || 'var(--color-bg-tertiary)' }}>
                                      <input 
                                        type="color" 
                                        value={shopSettings.card_typography?.[key] || '#ffffff'}
                                        onChange={(e) => setShopSettings(prev => ({...prev, card_typography: { ...prev.card_typography, [key]: e.target.value }}))} 
                                        className="absolute inset-0 opacity-0 cursor-pointer"
                                      />
                                    </label>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {appearanceTab === 'header' && (
                      <div className="tab-content-panel flex flex-col gap-sm">
                        <div className="creator-form-group px-md mt-sm">
                          <label className="creator-form-label">{tx('Profile Badge Frame')}</label>
                          <p className="text-xs text-secondary mb-md">{tx('Display an achievement frame around your avatar.')}</p>
                          <div className="creator-toggle-group flex gap-sm" style={{ width: 'fit-content' }}>
                            <button 
                              className={`creator-toggle-btn ${shopSettings.profile_frame?.enabled !== false ? 'active' : ''} px-md py-xs rounded-full border border-transparent text-sm`}
                              onClick={() => setShopSettings(prev => ({...prev, profile_frame: { ...prev.profile_frame, enabled: true, selected: 'gold' }}))}
                            >
                              {tx('Show Frame')}
                            </button>
                            <button 
                              className={`creator-toggle-btn ${shopSettings.profile_frame?.enabled === false ? 'active' : ''} px-md py-xs rounded-full border border-transparent text-sm`}
                              onClick={() => setShopSettings(prev => ({...prev, profile_frame: { ...prev.profile_frame, enabled: false }}))}
                            >
                              Hide
                            </button>
                          </div>
                        </div>

                        <div className="creator-form-group px-md mt-xl">
                          <div className="flex justify-between items-center mb-sm">
                            <label className="creator-form-label mb-0">{tx('Shop Badges (Max 5)')}</label>
                            <span className="text-xs font-medium text-secondary">{shopSettings.displayed_badges?.length || 0}/3</span>
                          </div>
                          
                          <div className="badge-inventory mt-md">
                            <div>
                              <span className="text-xs font-semibold text-secondary uppercase tracking-wider mb-xs block">{tx('Displayed on Shop (Drag to reorder)')}</span>
                              <div className="badge-row">
                                {(shopSettings.displayed_badges || []).map((badgeId, idx) => {
                                  const badge = BADGE_CATALOG.find(b => b.id === badgeId);
                                  if (!badge) return null;
                                  return (
                                    <div 
                                      key={badgeId} 
                                      draggable 
                                      onDragStart={(e) => { e.dataTransfer.setData('text/plain', idx.toString()); e.target.style.opacity = '0.5'; }}
                                      onDragOver={(e) => e.preventDefault()}
                                      onDrop={(e) => {
                                        const fromIdx = parseInt(e.dataTransfer.getData('text/plain'), 10);
                                        setShopSettings(prev => {
                                          const arr = [...(prev.displayed_badges || [])];
                                          const [moved] = arr.splice(fromIdx, 1);
                                          arr.splice(idx, 0, moved);
                                          return { ...prev, displayed_badges: arr };
                                        });
                                      }}
                                      onDragEnd={(e) => e.target.style.opacity = '1'}
                                      onClick={() => setShopSettings(prev => ({ ...prev, displayed_badges: prev.displayed_badges.filter(id => id !== badgeId) }))}
                                      className="badge-item active"
                                      title={tx('Click to remove')}
                                    >
                                      <BadgeIcon badge={badge} size="sm" />
                                      <span className="text-xs font-bold">{badge.title}</span>
                                      <X size={12} className="ml-xs opacity-60 hover:opacity-100" />
                                    </div>
                                  );
                                })}
                                {(shopSettings.displayed_badges || []).length === 0 && (
                                  <span className="text-sm text-secondary italic self-center ml-sm">{tx('No badges selected.')}</span>
                                )}
                              </div>
                            </div>

                            <div>
                              <span className="text-xs font-semibold text-secondary uppercase tracking-wider mb-xs block">{tx('Available Badges (Click to add)')}</span>
                              <div className="badge-row bg-transparent border-transparent px-0">
                                {(gamificationState?.unlockedBadges || []).filter(b => !(shopSettings.displayed_badges || []).includes(b)).map(badgeId => {
                                  const badge = BADGE_CATALOG.find(b => b.id === badgeId);
                                  if (!badge) return null;
                                  const isAtMax = (shopSettings.displayed_badges || []).length >= 3;
                                  return (
                                    <div 
                                      key={badgeId} 
                                      onClick={() => {
                                        if (isAtMax) return;
                                        setShopSettings(prev => ({ ...prev, displayed_badges: [...(prev.displayed_badges || []), badgeId] }));
                                      }}
                                      className={`badge-item ${isAtMax ? 'opacity-50 cursor-not-allowed' : ''}`}
                                      title={isAtMax ? 'Maximum of 3 badges reached' : 'Click to add'}
                                    >
                                      <BadgeIcon badge={badge} size="sm" />
                                      <span className="text-xs font-bold text-text-primary">{badge.title}</span>
                                    </div>
                                  );
                                })}
                                {(gamificationState?.unlockedBadges || []).filter(b => !(shopSettings.displayed_badges || []).includes(b)).length === 0 && (
                                  <span className="text-sm text-secondary italic self-center ml-sm">{tx('All unlocked badges are displayed.')}</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="creator-modal-footer">
              <button className="btn btn-primary w-full" onClick={saveEditSection} disabled={isSaving}>
                {isSaving ? <span className="loader spin" style={{width: 14, height: 14}}></span> : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      <div 
        className={`profile-cover relative transition-all ${isEditing ? 'edit-mode-wrapper group' : ''}${!shopSettings.banner_url && !shopSettings.banner_bg ? ' no-banner' : ''}`} 
        style={{ 
          backgroundImage: shopSettings.banner_url ? `url(${shopSettings.banner_url})` : (shopSettings.banner_bg?.type === 'gradient' ? `linear-gradient(${shopSettings.banner_bg.gradient.angle}deg, ${shopSettings.banner_bg.gradient.colorA}, ${shopSettings.banner_bg.gradient.colorB})` : 'none'),
          backgroundColor: shopSettings.banner_url ? 'transparent' : (shopSettings.banner_bg?.type === 'solid' ? shopSettings.banner_bg.solid.color : undefined),
        }}
      >
        {isEditing && (
          <>
            <div className="absolute flex gap-sm z-20" style={{ right: 48, bottom: 96 }}>
              <button 
                className="edit-mode-indicator relative top-auto right-auto" 
                onClick={() => bannerInputRef.current?.click()}
                title={tx('Edit Cover Banner')}
              >
                <Camera size={16} />
              </button>
              {shopSettings.banner_url && (
                <button 
                  className="edit-mode-indicator relative top-auto right-auto !text-red-500 hover:!bg-red-50 hover:!border-red-200" 
                  onClick={() => setShopSettings(prev => ({...prev, banner_url: null}))}
                  title={tx('Remove Banner')}
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <input type="file" hidden ref={bannerInputRef} onChange={(e) => handleImageUpload(e, 'banner')} accept="image/*" />
          </>
        )}
      </div>
      
      <div className="container" style={{ marginTop: '-80px', position: 'relative', zIndex: 10 }}>
        <div 
          className="profile-header-card bg-bg-card border border-border shadow-md relative"
          style={{
            background: headerBg ? (headerBg.type === 'gradient' && headerBg.gradient ? `linear-gradient(${headerBg.gradient.angle}deg, ${headerBg.gradient.colorA}, ${headerBg.gradient.colorB})` : (headerBg.solid ? headerBg.solid.color : 'var(--color-bg-card)')) : 'var(--color-bg-card)',
          }}
        >
          
          {isEditing && (
            <PortalWhen active>
            <div className="shop-edit-bar" role="toolbar" aria-label={sv('shopEdit.title')}>
              <div className="shop-edit-bar-label">
                <span className="shop-edit-dot" aria-hidden="true" />
                <span><b>{sv('shopEdit.title')}</b><small>{hasGlobalUnsavedChanges() ? sv('shopEdit.unsaved') : sv('shopEdit.hint')}</small></span>
              </div>
              <div className="shop-edit-bar-actions">
                <button className="btn btn-sm btn-outline" onClick={() => openEditSection('appearance')}>
                  <Palette size={15} /> {sv('shopEdit.look')}
                </button>
                <button className="btn btn-sm btn-ghost" onClick={cancelEdit}>{sv('shopEdit.cancel')}</button>
                <button className="btn btn-sm btn-primary" onClick={handleSave} disabled={isSaving}>
                  {isSaving ? <Loader2 size={15} className="spin" /> : <Check size={15} />} {sv('shopEdit.save')}
                </button>
              </div>
            </div>
            </PortalWhen>
          )}
          

          <div className={`profile-avatar-large relative ${isEditing ? 'edit-mode-wrapper group' : ''}`} style={{ background: 'transparent' }}>
            <AvatarFrame level={shopSettings.profile_frame?.enabled !== false ? creator.level : undefined} xp={creator.xp} badges={creator.displayed_badges || []} showLevel imageUrl={shopSettings.profile_image_url || creator.avatar_url} name={creator.username} size="xl" />
            {creator.is_pro && !isEditing && <ProBadge variant="avatar" size={26} />}
            {isEditing && (
              <>
                <div 
                  className="edit-mode-indicator pos-bottom-right" 
                  onClick={() => avatarInputRef.current?.click()}
                  title={tx('Edit Profile Picture')}
                >
                  <Camera size={16} />
                </div>
              </>
            )}
            <input type="file" hidden ref={avatarInputRef} onChange={(e) => handleImageUpload(e, 'avatar')} accept="image/*" />
          </div>
          
          <div className={`profile-info-main mt-md md:mt-0 relative rounded-lg p-xs -ml-xs border border-transparent transition-colors ${isEditing ? 'edit-mode-wrapper group hover:border-dashed hover:border-border' : ''}`}>
            <h1 className="profile-name flex items-center justify-center md:justify-start gap-xs">
              {shopSettings.name !== undefined ? shopSettings.name : (creator.name || creator.username)}
            </h1>
            {((shopSettings.bio !== undefined ? shopSettings.bio : creator.bio) || isOwner) && (
            <p className={`profile-bio mt-xs mx-auto md:mx-0 ${!(shopSettings.bio !== undefined ? shopSettings.bio : creator.bio) ? 'text-secondary opacity-60 italic' : ''}`}>
              {(shopSettings.bio !== undefined ? shopSettings.bio : creator.bio) || 'Write your bio...'}
            </p>
            )}
            
            {/* Owner: edit button sits in the action row (it used to float over the stats) */}
            {!isEditing && isOwner && (
              <div className="mt-md hidden md:flex justify-start gap-sm">
                <button className="btn btn-sm btn-outline flex-center gap-xs" onClick={() => setIsEditing(true)}>
                  <Edit2 size={14} /> {sv('shopEdit.open')}
                </button>
              </div>
            )}
            {!isOwner && user && (
              <div className="mt-md flex justify-center md:justify-start gap-sm">
                <button 
                  className={`btn btn-sm flex-center gap-xs ${profile?.following?.find(f => f.creatorId === creator.id) ? 'btn-secondary text-accent' : 'btn-outline'}`}
                  onClick={() => {
                    if (profile?.following?.find(f => f.creatorId === creator.id)) {
                      unfollowCreator(creator.id);
                    } else {
                      followCreator(creator.id);
                    }
                  }}
                >
                  <UserPlus size={14} /> 
                  {profile?.following?.find(f => f.creatorId === creator.id) ? tx('Followed') : tx('Follow')}
                </button>
                <button 
                  className="btn btn-sm btn-outline text-secondary hover:text-red-500 hover:border-red-200 hover:bg-red-50 transition-colors"
                  onClick={() => setIsReportModalOpen(true)}
                  title={tx('Report Profile')}
                >
                  <Flag size={14} />
                </button>
              </div>
            )}
            {!user && !isOwner && (
              <div className="mt-md flex justify-center md:justify-start gap-sm">
                <button className="btn btn-sm btn-outline flex-center gap-xs" onClick={() => navigate('/login')}>
                  <UserPlus size={14} /> {tx('Follow')}
                </button>
                <button 
                  className="btn btn-sm btn-outline text-secondary hover:text-red-500 hover:border-red-200 hover:bg-red-50 transition-colors"
                  onClick={() => navigate('/login')}
                  title={tx('Report Profile')}
                >
                  <Flag size={14} />
                </button>
              </div>
            )}

            {isEditing && (
              <>
                <div 
                  className="edit-mode-indicator" 
                  onClick={() => openEditSection('bio')}
                  title={tx('Edit Profile Info')}
                >
                  <Edit2 size={16} />
                </div>
              </>
            )}
          </div>

          <div className="profile-actions-stats flex items-center justify-center md:justify-end gap-xl w-full md:w-auto mt-lg md:mt-0 border-t border-border md:border-t-0 pt-md md:pt-0">
            {shopSettings.show_follower_count && (
              <div className="profile-stat">
                <span className="stat-num">{creator.follower_count || 0}</span>
                <span className="stat-lbl">{tx('Followers')}</span>
              </div>
            )}
            <div className="profile-stat">
              <span className="stat-num">{creatorProducts.length}</span>
              <span className="stat-lbl">{tx('Products')}</span>
            </div>
            <div className="profile-stat">
              <span className="stat-num" style={{ color: `var(--color-text-primary)` }}>{t(`grades.${gradeFor(creator.level).id}`, { defaultValue: gradeFor(creator.level).label })}</span>
              <span className="stat-lbl">{t('grades.level', { defaultValue: 'Level' })} {creator.level || 1}</span>
            </div>
            <div className="profile-stat">
              <div className="flex items-center gap-xs">
                {(() => {
                  // Average of the reviews on this creator's products ('—' when none yet)
                  const n = creatorProducts.reduce((acc, p) => acc + (Number(p.reviews_count ?? p.reviews) || 0), 0);
                  const avg = n ? creatorProducts.reduce((acc, p) => acc + (Number(p.rating) || 0) * (Number(p.reviews_count ?? p.reviews) || 0), 0) / n : null;
                  return (<>
                    <Star size={18} className="relative top-[-1px]" style={{ color: 'var(--color-gold, #B8972A)' }} fill={avg ? 'currentColor' : 'none'} />
                    <span className="stat-num">{avg ? avg.toFixed(1) : '—'}</span>
                  </>);
                })()}
              </div>
              <span className="stat-lbl">{tx('Rating')}</span>
            </div>
          </div>

          {/* Pinned badges */}
          {(creator.displayed_badges || []).length > 0 && (
            <div className="w-full mt-xl pt-lg border-t border-border relative z-20">
              <div className="shop-pinned-label">{t('badges.ui.pinned', { defaultValue: 'Pinned badges' })}</div>
              <div className="shop-pinned-row">
                {(creator.displayed_badges || []).map(badgeId => {
                  const badge = BADGE_CATALOG.find(b => b.id === badgeId);
                  if (!badge) return null;
                  return (
                    <div key={badge.id} className="shop-pinned-chip">
                      <BadgeIcon badge={badge} size="md" showTitle={false} />
                      <div>
                        <b>{t(`badges.${badge.id}.title`, { defaultValue: badge.title })}</b>
                        <small>{t(`badges.rarity.${badge.rarity}`, { defaultValue: RARITIES[badge.rarity].label })} · {t(`badges.${badge.id}.desc`, { defaultValue: badge.desc })}</small>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Links Placeholder inside Header Card (Optional) */}
          {(isOwner || cleanLinks(shopSettings.links).length > 0) && (
          <div className={`w-full mt-md pt-md border-t border-border relative rounded-lg p-xs -mx-xs border border-transparent transition-colors ${isEditing ? 'edit-mode-wrapper group hover:border-dashed hover:border-border' : ''}`}>
             <div className="flex flex-wrap gap-sm justify-center md:justify-start">
               {cleanLinks(shopSettings.links).length === 0 ? (
                 <span className="text-secondary text-sm italic py-xs">{tx('Add your TikTok, YouTube, Instagram… so people can follow you.')}</span>
               ) : (
                 cleanLinks(shopSettings.links).map((link, i) => (
                   <a key={i} href={link.url} target="_blank" rel="noopener noreferrer nofollow" className="social-chip" title={link.title} aria-label={link.title}>
                     <SocialIcon platform={link.platform} size={18} />
                   </a>
                 ))
               )}
             </div>
             {isEditing && (
              <>
                <div 
                  className="edit-mode-indicator" 
                  onClick={() => openEditSection('links')}
                  title={tx('Edit Links')}
                >
                  <Edit2 size={16} />
                </div>
              </>
            )}
          </div>
          )}
        </div>

        {/* Featured Products (visitors only see it when something is featured) */}
        {(isEditing || (shopSettings.show_featured !== false && (isOwner || (shopSettings.featured_products || []).some(id => creatorProducts.some(p => p.id === id))))) && (
          <>
            <div 
              className={`profile-content mb-xl relative p-md -mx-md border rounded-xl transition-all ${isEditing ? 'edit-mode-wrapper group' : 'border-transparent'} ${shopSettings.show_featured === false ? 'opacity-50 grayscale' : ''} ${isDraggingOverFeatured ? 'bg-bg-secondary border-accent border-dashed' : (isEditing ? 'hover:border-dashed hover:border-border border-transparent' : '')}`}
              onDragOver={(e) => {
                if (isEditing) {
                  e.preventDefault();
                  setIsDraggingOverFeatured(true);
                }
              }}
              onDragLeave={(e) => {
                if (isEditing) {
                  e.preventDefault();
                  setIsDraggingOverFeatured(false);
                }
              }}
              onDrop={(e) => {
                if (!isEditing || draggedIdx === null) return;
                e.preventDefault();
                setIsDraggingOverFeatured(false);
                const product = orderedProducts[draggedIdx];
                const featuredProductIds = shopSettings.featured_products || [];
                if (product && !featuredProductIds.includes(product.id)) {
                  setShopSettings(prev => ({ ...prev, featured_products: [...featuredProductIds, product.id] }));
                }
              }}
            >
              <div className="flex items-center justify-between mb-lg relative z-30">
                <div className="flex items-center gap-sm">
                  <h2 className="text-xl font-bold">{sv('shopEdit.featured')}</h2>
                  {shopSettings.show_featured === false && (
                    <span className="text-xs font-bold uppercase tracking-wider text-secondary border border-border px-xs py-1 rounded">Hidden</span>
                  )}
                </div>
                {isEditing && (
                  <div className="flex gap-sm items-center z-40 relative">
                    <button 
                      className={`flex-center gap-sm px-md py-sm rounded-full text-sm font-bold shadow-sm transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 border ${shopSettings.show_featured === false ? 'bg-bg-secondary text-text-primary border-border hover:bg-bg-tertiary' : 'bg-accent text-on-accent border-transparent hover:shadow-md'}`}
                      onClick={() => setShopSettings(prev => ({...prev, show_featured: prev.show_featured === false ? true : false}))}
                      title={shopSettings.show_featured === false ? 'Click to make Visible' : 'Click to Hide'}
                    >
                      {shopSettings.show_featured === false ? <EyeOff size={16} /> : <Eye size={16} />} 
                      {shopSettings.show_featured === false ? sv('shopEdit.hidden') : sv('shopEdit.visible')}
                    </button>
                  </div>
                )}
              </div>
              {creatorProducts.length === 0 ? (
                 <p className="text-secondary relative z-30">{sv('shopEdit.noFeature')}</p>
              ) : (shopSettings.featured_products || []).length === 0 ? (
                 <p className="text-secondary relative z-30">{tx('No products have been featured yet. Edit your shop to select featured products.')}</p>
              ) : (
                <div className="products-grid relative z-30">
                   {orderedProducts.filter(p => (shopSettings.featured_products || []).includes(p.id)).map(product => (
                     <div key={product.id} className="relative group/featured">
                       <ProductCard 
                         product={{...product, creatorName: shopSettings.name || creator.name || creator.username}} 
                         cardStyle={getCardStyles(shopSettings, true)}
                       />
                       {isEditing && (
                         <button 
                           className="absolute -top-sm -right-sm bg-bg-card border border-border p-xs rounded-full shadow-sm opacity-0 group-hover/featured:opacity-100 transition-opacity z-50 text-red-500 hover:bg-red-50 hover:border-red-200"
                           onClick={(e) => {
                             e.preventDefault();
                             e.stopPropagation();
                             const newFeatured = (shopSettings.featured_products || []).filter(id => id !== product.id);
                             setShopSettings(prev => ({ ...prev, featured_products: newFeatured }));
                           }}
                           title={tx('Remove from featured')}
                         >
                           <X size={14} />
                         </button>
                       )}
                     </div>
                   ))}
                </div>
              )}
            </div>

            {/* Separator between Featured and All Products */}
            <hr className="my-xl" style={{ borderColor: 'var(--color-accent)', opacity: 0.3, borderWidth: '2px', borderStyle: 'solid', borderRadius: '2px' }} />
          </>
        )}

        {creator?.id && !isEditing && <CreatorServices sellerId={isMockModeCP ? creator.username : creator.id} username={creator.username} />}

        {/* All Product Grid */}
        <div className="profile-content">
          <h2 className="text-xl font-bold mb-lg">{sv('shopEdit.all')}</h2>
          {creatorProducts.length === 0 ? (
            <div className="premium-empty-state">
              <div className="empty-illustration">
                <LayoutDashboard size={48} />
              </div>
              <h3 className="text-lg font-bold mb-xs">{sv('shopEdit.none')}</h3>
              <p className="text-secondary max-w-sm mx-auto mb-lg">{sv('shopEdit.noneText')}</p>
              {isOwner && !isEditing && (
                <Link to="/dashboard/upload" className="btn btn-primary">
                  {tx('Publish your first product')}
                </Link>
              )}
            </div>
          ) : (
            <div className="pgrid">
              {orderedProducts
                .filter(product => !(shopSettings.show_featured !== false || isEditing) || !(shopSettings.featured_products || []).includes(product.id))
                .map((product, idx) => (
                <div 
                  key={product.id}
                  draggable={isEditing}
                  onDragStart={(e) => handleDragStart(e, idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDragEnd={handleDragEnd}
                  className={`relative ${isEditing ? 'cursor-grab active:cursor-grabbing group' : ''}`}
                >
                  <ProductCard 
                    product={{...product, creatorName: shopSettings.name || creator.name || creator.username}} 
                    cardStyle={getCardStyles(shopSettings, isEditing)}
                  />
                  {isEditing && (
                    <div className="absolute top-sm right-sm bg-bg-card border border-border p-xs rounded shadow-sm opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      <GripVertical size={16} className="text-secondary" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {creator && (
        <ReportModal 
          isOpen={isReportModalOpen} 
          onClose={() => setIsReportModalOpen(false)} 
          type="creator" 
          targetId={creator.id} 
        />
      )}

      {/* Mobile Sticky Edit Button */}
      {!isEditing && isOwner && (
        <div className="md:hidden fixed bottom-md left-1/2 -translate-x-1/2" style={{ zIndex: 40, width: 'calc(100% - 32px)', maxWidth: '340px' }}>
          <button 
            className="btn btn-primary w-full flex-center gap-sm shadow-xl rounded-full py-md text-base" 
            onClick={() => setIsEditing(true)}
          >
            <Edit2 size={18} /> {tx('Edit My Shop')}
          </button>
        </div>
      )}
    </div>
  );
}
