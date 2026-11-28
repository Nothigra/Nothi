import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router';
import { 
  Upload, Plus, Info, Check, Image as ImageIcon, File, Video, 
  AlertCircle, X, Type, Tag, Globe, Settings, ExternalLink, CheckCircle2, Eye, ChevronDown, Rocket, Loader2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { CATEGORIES, SOFTWARE_LIST, STYLE_LIST, SOFTWARE_ALL, SOFTWARE_ALL_LABEL, ANY_SOFTWARE_CATEGORIES, toggleSoftwareSelection, STYLE_ALL, STYLE_ALL_LABEL, toggleStyleSelection } from '../../lib/seed';
import Input from '../../components/ui/Input';
import Textarea from '../../components/ui/Textarea';
import CurrencyInput from '../../components/ui/CurrencyInput';
import Select from '../../components/ui/Select';
import Checkbox from '../../components/ui/Checkbox';
import Toggle from '../../components/ui/Toggle';
import { m as motion, AnimatePresence } from 'framer-motion';
import { cleanupOldProductFiles, createProduct, requestProductFileUploadUrl, updateProduct } from '../../api/productApi';
import UploadExtras, { EMPTY_EXTRAS, extrasPayload } from '../../components/v2/UploadExtras';
import { ShopNeeded } from '../v2/ServicesPages';
import { getSellerStatus, checkV2Ready, addVersion } from '../../api/v2Api';
import { supabase, withTimeoutSafety } from '../../lib/supabase';
import { PLAN_LIMITS, isPro, getPlanLimits, formatFileSize } from '../../config/plans';
import { activateProBoost, startBoostCheckout, billingErrorMessage } from '../../api/billingApi';
import MediaUploader from '../../components/upload/MediaUploader';

import { useTranslation } from 'react-i18next';
import { languages } from '../../config/i18n';
import { useGamification } from '../../context/GamificationContext';
import './UploadProductPage.css';
import { isNativeApp } from '../../lib/native';

import {
  formatEur, MIN_SALE_PRICE, toDateInputValue, todayInputValue,
  validatePromo, promoPayload, BOOST_PLANS, ALLOWED_EXTENSIONS, fileFacts,
} from '../../lib/productPublishing';

export default function UploadProductPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, updateProfile, isMockMode } = useAuth();
  const { refreshState } = useGamification();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFileUploading, setIsFileUploading] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [showValidationErrors, setShowValidationErrors] = useState(false);

  const [revenue, setRevenue] = useState({ gross: 0, commission: 0, stripeFee: 0, net: 0 });
  const [selectedBoost, setSelectedBoost] = useState('none');
  const [isBoostExpanded, setIsBoostExpanded] = useState(false);
  
  const { i18n } = useTranslation();
  const baseLang = (i18n.language || 'en').split('-')[0];

  const searchParams = new URLSearchParams(location.search);
  const isEditing = searchParams.has('edit');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    category: CATEGORIES[0].id,
    software: [],
    style: [],
    videoUrl: '',
    visibility: 'public',
    // Promotion (all amounts in EUR). Validated again by the DB constraint
    // products_sale_price_valid and applied at checkout server-side.
    promoEnabled: false,
    salePrice: '',
    saleEndsAt: '', // YYYY-MM-DD, optional
  });
  const [promoError, setPromoError] = useState('');
  // v2: ZIP contents, version, needs, rights… + the shop must be open (identity / parent)
  const [extras, setExtras] = useState(EMPTY_EXTRAS);
  const [shopStatus, setShopStatus] = useState('ready');
  const [v2Ready, setV2Ready] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  useEffect(() => { getSellerStatus().then(setShopStatus); checkV2Ready().then(setV2Ready); }, []);
  // Draft saved on this device while you type (new products only)
  useEffect(() => {
    if (isEditing) return;
    try {
      const d = JSON.parse(localStorage.getItem('nothi-upload-draft') || 'null');
      if (d?.form?.title) { setFormData((f) => ({ ...f, ...d.form })); setExtras((x) => ({ ...x, ...d.extras, files: [], hash: null, rights: false })); setDraftRestored(true); }
    } catch { /* ignore */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (isEditing) return undefined;
    const t = setTimeout(() => {
      try { if (formData.title) localStorage.setItem('nothi-upload-draft', JSON.stringify({ form: formData, extras: { ...extras, files: [], hash: null } })); } catch { /* ignore */ }
    }, 800);
    return () => clearTimeout(t);
  }, [formData, extras, isEditing]);

  const thumbnailInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const draftIdRef = useRef(null);
  
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [mediaItems, setMediaItems] = useState([]);
  const [mediaError, setMediaError] = useState('');
  
  const [productFile, setProductFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [fileUploadProgress, setFileUploadProgress] = useState(0); // 0–100

  // Plan-gated limits (display + early feedback). The server enforces the
  // same limits: file size in generate-product-file-upload-url, product count
  // in a DB trigger — see src/config/plans.js.
  const IS_PRO = isPro(profile);
  const { maxFileSizeMB: MAX_FILE_SIZE_MB, maxProducts: MAX_PRODUCTS } = getPlanLimits(profile);
  const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
  const [productCount, setProductCount] = useState(null);
  const atProductLimit = !isEditing && !IS_PRO && productCount !== null && productCount >= MAX_PRODUCTS;

  useEffect(() => {
    if (isMockMode || isEditing || IS_PRO || !profile?.id) return;
    let cancelled = false;
    withTimeoutSafety(() =>
      supabase.from('products').select('id', { count: 'exact', head: true }).eq('seller_id', profile.id)
    ).then(({ count }) => { if (!cancelled) setProductCount(count ?? 0); })
     .catch(() => {});
    return () => { cancelled = true; };
  }, [profile?.id, IS_PRO, isEditing]);

  useEffect(() => {
    if (isEditing && location.state?.product) {
      const p = location.state.product;
      setFormData(prev => ({
        ...prev,
        title: p.title || '',
        description: p.description || '',
        price: p.price !== undefined && p.price !== null ? p.price.toString() : '',
        category: p.category || CATEGORIES[0].id,
        software: p.software || [],
        style: p.style || [],
        features: p.features || [],
        tags: p.tags ? (Array.isArray(p.tags) ? p.tags.join(', ') : p.tags) : '',
        visibility: p.visibility || 'public',
        videoUrl: p.videoUrl || '',
        promoEnabled: p.sale_price != null,
        salePrice: p.sale_price != null ? String(p.sale_price) : '',
        saleEndsAt: p.sale_ends_at ? toDateInputValue(p.sale_ends_at) : '',
      }));
      const req = p.requirements || {};
      setExtras({ ...EMPTY_EXTRAS, version: p.version || '1.0', reqSoftware: req.software || '', reqPlugins: req.plugins || '', reqNotes: req.notes || '',
        pwyw: !!p.pay_what_you_want, bundleIds: p.bundle_product_ids || [], before: p.compare_media?.before || '', after: p.compare_media?.after || '',
        rights: !!p.rights_confirmed_at, files: Array.isArray(p.files_list) ? p.files_list : [] });
      
      // Hydrate media items
      if (p.media && Array.isArray(p.media)) {
        setMediaItems(p.media.map(m => ({
          ...m,
          id: Math.random().toString(36).substring(7),
          isUploading: false
        })));
      } else if (p.thumbnailUrl) {
        // Fallback for older format
        setMediaItems([{
          id: Math.random().toString(36).substring(7),
          type: 'image',
          url: p.thumbnailUrl,
          isUploading: false
        }]);
      }
    }
  }, [isEditing, location.state]);

  useEffect(() => {
    const price = parseFloat(formData.price);
    if (!price || isNaN(price) || price <= 0) {
      setRevenue({ gross: 0, commission: 0, stripeFee: 0, net: 0 });
      return;
    }

    const priceInCents = Math.round(price * 100);
    const commission = Math.round(priceInCents * 0.05); // 5% platform fee
    const stripeFee = Math.round(priceInCents * 0.015) + 25; // ~1.5% + 0.25 fixed fee estimate
    const net = Math.max(priceInCents - commission - stripeFee, 0);

    setRevenue({
      gross: priceInCents / 100,
      commission: commission / 100,
      stripeFee: stripeFee / 100,
      net: net / 100
    });
  }, [formData.price]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handlePriceChange = (e) => {
    let newPrice = e.target.value;
    if (newPrice !== '' && Number(newPrice) < 0) newPrice = '0';
    setFormData({...formData, price: newPrice});
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setFileError('');
    setFileUploadProgress(0);
    
    if (file) {
      // Client-side extension check (mirrors server allowlist)
      const ext = '.' + (file.name.split('.').pop() ?? '').toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        setFileError(`File type '${ext}' is not allowed. Allowed: ${[...ALLOWED_EXTENSIONS].join(', ')}`);
        setProductFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        const limitLabel = MAX_FILE_SIZE_MB >= 1024 ? `${MAX_FILE_SIZE_MB / 1024} GB` : `${MAX_FILE_SIZE_MB} MB`;
        setFileError(`File is too large. Maximum size is ${limitLabel} on the ${IS_PRO ? 'Pro' : 'Free'} plan.`);
        setProductFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
      setProductFile(file);
    }
  };

  const removeFile = (e) => {
    e.stopPropagation();
    setProductFile(null);
    setFileError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canPublish) {
      setShowValidationErrors(true);
      setPublishError("Please fill in all missing areas highlighted in red, including Category, Software, and Style.");
      return;
    }
    if (fileError) return;
    if (v2Ready && shopStatus !== 'ready') { setPublishError('Open your shop first (Dashboard → Open my shop).'); return; }
    if (v2Ready && !extras.rights) { setPublishError('Please confirm you own the rights to everything in this asset.'); return; }

    const promoProblem = validatePromo(formData);
    if (promoProblem) {
      setPromoError(promoProblem);
      setPublishError(promoProblem);
      return;
    }
    
    // Enforce mandatory product file for publishing (bypass if editing since they already have one)
    if (!productFile && !isMockMode && !isEditing) {
      setFileError('A downloadable product file is required before publishing.');
      return;
    }
    
    setIsSubmitting(true);
    setPublishError('');

    const baseTitle = formData.title || 'Untitled Product';
    const baseDesc = formData.description || '';
    const validMedia = mediaItems.filter(i => !i.isUploading && i.url);

    const productPayload = {
      title: baseTitle,
      description: baseDesc,
      price: parseFloat(formData.price) || 0,
      category: formData.category,
      media: validMedia.map((m, idx) => ({ type: m.type, url: m.url, posterUrl: m.posterUrl, ...(m.thumbUrl ? { thumbUrl: m.thumbUrl } : {}), order: idx })),
      software: formData.software,
      style: formData.style,
      ...promoPayload(formData),
      ...(v2Ready ? extrasPayload(extras, { editing: isEditing }) : {}),
    };

    if (isMockMode) {
      setTimeout(async () => {
        const currentProducts = profile?.products || [];
        if (isEditing) {
          const updated = currentProducts.map(p => p.id === location.state.product.id ? { ...p, ...productPayload } : p);
          await updateProfile({ products: updated });
        } else {
          const mockProduct = {
            ...productPayload,
            status: 'published',
            id: 'prod-' + Date.now(),
            creator_id: profile?.id,
            sales_count: 0,
            revenue: 0,
            created_at: new Date().toISOString()
          };
          await updateProfile({ products: [mockProduct, ...currentProducts] });
        }
        navigate('/dashboard/products');
      }, 800);
      return;
    }

    try {
      if (isEditing) {
        // === UPDATE EXISTING PRODUCT FLOW ===
        const productId = location.state.product.id;
        
        if (productFile) {
          // User chose to upload a new file during edit
          setIsFileUploading(true);
          setFileUploadProgress(0);
          
          const { uploadUrl, filePath } = await requestProductFileUploadUrl({
            productId,
            filename: productFile.name,
            contentType: productFile.type || 'application/octet-stream',
            fileSize: productFile.size,
          });
          
          const uploadRes = await fetch(uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Type': productFile.type || 'application/octet-stream' },
            body: productFile,
          });
          
          if (!uploadRes.ok) throw new Error(`File upload failed (HTTP ${uploadRes.status})`);
          setFileUploadProgress(100);
          
          productPayload.file_path = filePath;
          Object.assign(productPayload, fileFacts(productFile));
          setIsFileUploading(false);
        }
        
        // Update product metadata (and new file_path if applicable)
        const updated = await updateProduct(productId, productPayload);
        if (!updated) throw new Error('Could not save your changes. Please check the price and promotion, then try again.');
        if (productPayload.file_path) cleanupOldProductFiles(productId);
        // New version number → buyers get "update available" (and download it again for free)
        if (v2Ready && extras.version && extras.version !== (location.state.product.version || '1.0')) {
          await addVersion(productId, { version: extras.version, notes: extras.versionNotes || null }).catch(() => {});
        }
        try { localStorage.removeItem('nothi-upload-draft'); } catch { /* ignore */ }
        
      } else {
        // === CREATE NEW PRODUCT FLOW ===
        productPayload.status = 'draft';
        productPayload.seller_id = profile?.id;
        
        // A retry after a failed upload reuses the draft made by the first try
        // instead of leaving one orphan draft per attempt.
        let res;
        if (draftIdRef.current) {
          const edits = { ...productPayload };
          delete edits.status;
          delete edits.seller_id;
          await updateProduct(draftIdRef.current, edits);
          res = { id: draftIdRef.current };
        } else {
          res = await createProduct(productPayload);
          if (!res) throw new Error('Failed to create product record.');
          if (res.limitReached) {
            throw new Error(`The Free plan allows ${PLAN_LIMITS.free.maxProducts} products. Go Pro for unlimited products.`);
          }
          draftIdRef.current = res.id;
        }
        
        // Upload the required file
        setIsFileUploading(true);
        setFileUploadProgress(0);
        
        const { uploadUrl, filePath } = await requestProductFileUploadUrl({
          productId: res.id,
          filename: productFile.name,
          contentType: productFile.type || 'application/octet-stream',
          fileSize: productFile.size,
        });
        
        const uploadRes = await fetch(uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': productFile.type || 'application/octet-stream' },
          body: productFile,
        }).catch(() => { throw new Error('The file could not be uploaded. Check your connection and try again.'); });
        
        if (!uploadRes.ok) throw new Error(`File upload failed (HTTP ${uploadRes.status})`);
        setFileUploadProgress(100);
        
        // Publish it
        await updateProduct(res.id, { file_path: filePath, ...fileFacts(productFile), status: 'published' });
        try { localStorage.removeItem('nothi-upload-draft'); } catch { /* ignore */ }
        setIsFileUploading(false);
        
        // Refresh XP gamification state
        refreshState();

        // Optional boost chosen at publish time. The product is already live;
        // a boost problem must never make the publish itself look failed.
        const boostPlan = BOOST_PLANS.find(p => p.id === selectedBoost);
        if (!isMockMode && boostPlan && boostPlan.days > 0) {
          if (IS_PRO) {
            try {
              await activateProBoost(res.id, boostPlan.days);
            } catch (boostErr) {
              navigate('/dashboard/products', { state: { boostError: billingErrorMessage(boostErr) } });
              return;
            }
          } else {
            try {
              await startBoostCheckout(res.id, boostPlan.days); // redirects to Stripe
            } catch (boostErr) {
              navigate('/dashboard/products', { state: { boostError: billingErrorMessage(boostErr) } });
            }
            return;
          }
        }
      }
      
      navigate('/dashboard/products');
    } catch (err) {
      console.error('Publish error:', err);
      setPublishError(err.message || 'An unexpected error occurred while saving.');
      setIsFileUploading(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasGeneral = formData.title.length > 2 && 
                     formData.description.length > 0 &&
                     formData.category &&
                     formData.software.length > 0 &&
                     formData.style.length > 0;
  const hasMedia = mediaItems.some(i => !i.isUploading && i.url);
  const hasFiles = !!productFile || isEditing;
  const hasPricing = formData.price !== '';
  const canPublish = hasGeneral && hasMedia && hasFiles && hasPricing && !isSubmitting && !isFileUploading;
  
  const currentStep = hasGeneral ? (hasMedia ? (hasFiles ? (hasPricing ? 5 : 4) : 3) : 2) : 1;

  return (
    <div className="dashboard-page pb-3xl">
      {/* Page Header */}
      <div className="dashboard-page-header mb-xl">
        <div>
          <h1 className="dashboard-title">{isEditing ? 'Edit Product' : 'Publish New Product'}</h1>
          <p className="dashboard-subtitle">Create a professional listing to start selling.</p>
        </div>
      </div>

      {/* Progress Steps */}
      <div className="up-progress hidden md:flex">
        <div className={`up-step ${hasGeneral ? 'completed' : 'active'}`}>
          <div className="up-step-dot">{hasGeneral ? <Check size={14} /> : 1}</div>
          <span className="up-step-label">General</span>
        </div>
        <div className={`up-step ${hasMedia ? 'completed' : (currentStep === 2 ? 'active' : '')}`}>
          <div className="up-step-dot">{hasMedia ? <Check size={14} /> : 2}</div>
          <span className="up-step-label">Media</span>
        </div>
        <div className={`up-step ${hasFiles ? 'completed' : (currentStep === 3 ? 'active' : '')}`}>
          <div className="up-step-dot">{hasFiles ? <Check size={14} /> : 3}</div>
          <span className="up-step-label">Files</span>
        </div>
        <div className={`up-step ${hasPricing ? 'completed' : (currentStep === 4 ? 'active' : '')}`}>
          <div className="up-step-dot">{hasPricing ? <Check size={14} /> : 4}</div>
          <span className="up-step-label">Pricing</span>
        </div>
        <div className={`up-step ${currentStep === 5 ? 'active' : ''}`}>
          <div className="up-step-dot">5</div>
          <span className="up-step-label">Publish</span>
        </div>
      </div>

      {atProductLimit && (
        <div className="max-w-3xl mx-auto mb-lg p-lg rounded-xl border border-border bg-bg-card flex flex-col gap-sm" role="alert">
          <strong>You've reached the {MAX_PRODUCTS}-product limit of the Free plan.</strong>
          <span className="text-secondary text-sm">Upgrade to Pro to publish unlimited products, upload files up to {formatFileSize(PLAN_LIMITS.pro.maxFileSizeMB)} and get monthly boosts.</span>
          {!isNativeApp && <Link to="/pricing" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>See Pro</Link>}
        </div>
      )}

      {v2Ready && shopStatus !== 'ready' && <div className="max-w-3xl mx-auto mb-lg"><ShopNeeded status={shopStatus} /></div>}
      {draftRestored && (
        <div className="max-w-3xl mx-auto mb-lg v2-card" style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'space-between' }}>
          <span className="text-sm">Draft restored from this device.</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => { localStorage.removeItem('nothi-upload-draft'); window.location.reload(); }}>Start over</button>
        </div>
      )}
      <form className="max-w-3xl mx-auto flex flex-col gap-xl" onSubmit={handleSubmit} noValidate>
        
        {/* ─── SECTION 1: General Information ─── */}
        <div className="up-section">
          <div className="up-section-header">
            <div className="up-section-icon"><Type size={16} /></div>
            <h3>General Information</h3>
          </div>

          <div className="up-field">
            <Input
              type="text"
              name="title"
              placeholder="Product Title (e.g. Ultimate UI Kit 2026) *"
              value={formData.title || ''}
              onChange={handleChange}
              error={showValidationErrors && formData.title.length <= 2 ? "Title needs at least 3 characters" : null}
              required
            />
          </div>

          <div className="up-field">
            <div className="flex justify-end mb-xs">
              <span className="text-xs text-secondary">Descriptions over 150 words convert 20% better.</span>
            </div>
            <Textarea
              name="description"
              minRows={8}
              placeholder="Description * (What's included? Who is it for?)"
              value={formData.description || ''}
              onChange={handleChange}
              error={showValidationErrors && formData.description.length === 0 ? "Description is required" : null}
              required
            />
          </div>

          <div className="up-field">
            <div style={{ maxWidth: 360 }}>
              <CurrencyInput 
                name="price"
                min="0"
                currency="EUR"
                currencies={[{ value: 'EUR', label: 'EUR', symbol: '€' }]}
                hint="Prices are set and charged in euros (EUR)."
                placeholder="Product Price *"
                value={formData.price}
                onChange={handlePriceChange}
                required
              />
            </div>

            {revenue.gross > 0 && (
              <div className="up-revenue mt-md" style={{ maxWidth: 360 }}>
                <div className="up-revenue-row text-sm text-secondary">
                  <span>Platform fee (5%):</span>
                  <span className="text-danger">-{formatEur(revenue.commission)}</span>
                </div>
                <div className="up-revenue-row text-sm text-secondary">
                  <span>Estimated Stripe fee (~1.5% + €0.25):</span>
                  <span className="text-danger">-{formatEur(revenue.stripeFee)}</span>
                </div>
                <div className="up-revenue-row total mt-xs pt-xs border-t border-border">
                  <span className="font-bold text-primary">You'll receive approximately:</span>
                  <span className="text-success font-bold">{formatEur(revenue.net)}</span>
                </div>
                
                <p className="mt-sm text-xs text-tertiary leading-relaxed">
                  *Note: This is an estimate. Exact Stripe fees are confirmed at the time of purchase and may vary slightly by the buyer's card type and country.
                </p>

                {revenue.net <= 0 && (
                  <div className="mt-sm flex items-start gap-xs text-xs text-danger">
                    <AlertCircle size={14} className="shrink-0 mt-xs" />
                    <p>Price is too low to cover fixed transaction fees. Please increase.</p>
                  </div>
                )}
              </div>
            )}

            {parseFloat(formData.price) > 0 && (
              <div className="up-promo mt-lg" style={{ maxWidth: 360 }}>
                <Toggle
                  label="Put this product on sale"
                  checked={formData.promoEnabled}
                  onChange={(e) => {
                    setPromoError('');
                    setFormData(prev => ({ ...prev, promoEnabled: e.target.checked }));
                  }}
                />

                {formData.promoEnabled && (
                  <div className="up-promo-fields">
                    <CurrencyInput
                      name="salePrice"
                      min={MIN_SALE_PRICE}
                      currency="EUR"
                      currencies={[{ value: 'EUR', label: 'EUR', symbol: '€' }]}
                      placeholder="Sale price *"
                      value={formData.salePrice}
                      onChange={(e) => {
                        setPromoError('');
                        setFormData(prev => ({ ...prev, salePrice: e.target.value }));
                      }}
                      error={promoError || null}
                      hint={(() => {
                        const price = parseFloat(formData.price);
                        const sale = parseFloat(formData.salePrice);
                        if (!sale || !price || sale >= price) return `Must be lower than ${formatEur(price || 0)}.`;
                        return `-${Math.round((1 - sale / price) * 100)}% · buyers pay ${formatEur(sale)} instead of ${formatEur(price)}`;
                      })()}
                    />
                    <Input
                      type="date"
                      label="Ends on (optional)"
                      value={formData.saleEndsAt}
                      min={todayInputValue()}
                      onChange={(e) => {
                        setPromoError('');
                        setFormData(prev => ({ ...prev, saleEndsAt: e.target.value }));
                      }}
                      hint={formData.saleEndsAt ? 'The sale stops at the end of this day.' : 'Leave empty to keep the sale running until you turn it off.'}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="up-field">
            <Select
              value={formData.category}
              onChange={(val) => setFormData({
                ...formData,
                category: val,
                // SFX / overlays usually work everywhere: preselect "All software" when nothing is picked yet
                software: formData.software.length === 0 && ANY_SOFTWARE_CATEGORIES.includes(val) ? [SOFTWARE_ALL] : formData.software,
              })}
              options={CATEGORIES.map(c => ({ value: c.id, label: c.name }))}
              placeholder="Select Category *"
              searchable={true}
              error={showValidationErrors && !formData.category ? "Category is required" : null}
            />
          </div>

          <div className="up-field">
            <div className="up-field-label">Software Compatibility</div>
            <Select
              multiple={true}
              searchable={true}
              value={formData.software}
              onChange={(val) => setFormData({...formData, software: toggleSoftwareSelection(val, formData.software)})}
              options={[{ value: SOFTWARE_ALL, label: `${SOFTWARE_ALL_LABEL} (SFX, music, images…)` }, ...SOFTWARE_LIST.map(sw => ({ value: sw, label: sw }))]}
              placeholder="Select software tools..."
              error={showValidationErrors && formData.software.length === 0 ? "Software is required" : null}
            />
          </div>

          <div className="up-field">
            <div className="up-field-label">Style of Editing</div>
            <Select
              multiple={true}
              searchable={true}
              value={formData.style}
              onChange={(val) => setFormData({...formData, style: toggleStyleSelection(val, formData.style)})}
              options={[{ value: STYLE_ALL, label: STYLE_ALL_LABEL }, ...STYLE_LIST.map(st => ({ value: st, label: st }))]}
              placeholder="Select editing styles..."
              error={showValidationErrors && formData.style.length === 0 ? "Style is required" : null}
            />
          </div>
        </div>

        {/* ─── SECTION 2: Media & Assets ─── */}
        <div className="up-section">
          <div className="up-section-header">
            <div className="up-section-icon"><ImageIcon size={16} /></div>
            <h3>Media & Assets</h3>
          </div>
          <div className="up-field">
            <div className="up-field-label">Gallery Images & Videos</div>
            <MediaUploader mediaItems={mediaItems} setMediaItems={setMediaItems} />
            {mediaError && <p className="text-sm text-danger mt-sm font-medium flex items-center gap-xs"><AlertCircle size={14}/> {mediaError}</p>}
          </div>

          {/* Product File Upload */}
          <div className="up-field">
            <div className="up-field-label">
              Product File <span style={{ fontWeight: 400, color: 'var(--color-text-tertiary)' }}>(The asset they buy)</span>
            </div>
            
            <div 
              className={`up-dropzone ${productFile ? 'has-file' : ''} ${fileError ? 'has-error' : ''}`}
              onClick={() => !productFile && fileInputRef.current?.click()}
            >
              {productFile ? (
                <div className="up-file-info">
                  <div className="up-file-check">
                    <Check size={28} />
                  </div>
                  <p className="up-dropzone-title" style={{ maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{productFile.name}</p>
                  <p className="up-dropzone-sub mt-xs">{(productFile.size / (1024 * 1024)).toFixed(2)} MB</p>

                  <button 
                    type="button"
                    className="up-remove-btn"
                    onClick={removeFile}
                  >
                    <X size={18} />
                  </button>
                </div>
              ) : (
                <>
                  <div className="up-dropzone-icon">
                    <File size={24} />
                  </div>
                  <p className="up-dropzone-title">Upload your digital product</p>
                  <p className="up-dropzone-sub">.ZIP, .MP4, .CUBE, .AEP, etc.</p>
                </>
              )}
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                className="hidden" 
              />
            </div>
            {fileError && <p className="text-sm text-danger mt-sm font-medium flex items-center gap-xs"><AlertCircle size={14}/> {fileError}</p>}
            
            <div className="flex justify-between items-center mt-sm">
              <span className="text-xs text-secondary font-medium">
                Max {formatFileSize(MAX_FILE_SIZE_MB)} &mdash; {IS_PRO ? 'Pro' : 'Free'} plan
              </span>
              {!IS_PRO && !isNativeApp && (
                <Link to="/pricing" className="text-xs text-accent opacity-80 hover:opacity-100 transition-opacity flex items-center gap-xs">
                  <Globe size={12} /> Go Pro for {formatFileSize(PLAN_LIMITS.pro.maxFileSizeMB)} uploads
                </Link>
              )}
            </div>
            {isFileUploading && fileUploadProgress > 0 && fileUploadProgress < 100 && (
              <div className="mt-sm">
                <div className="flex justify-between text-xs text-secondary mb-xs">
                  <span>Uploading file...</span>
                  <span>{fileUploadProgress}%</span>
                </div>
                <div style={{ height: 4, borderRadius: 2, background: 'var(--color-bg-secondary)' }}>
                  <div style={{ height: '100%', width: `${fileUploadProgress}%`, borderRadius: 2, background: 'var(--color-primary)', transition: 'width 0.3s ease' }} />
                </div>
              </div>
            )}
            </div>
          </div>

        <UploadExtras value={extras} onChange={setExtras} productFile={productFile} form={formData} mediaItems={mediaItems}
          editing={isEditing} editingId={location.state?.product?.id} />

        {/* ─── SECTION 3: Boost Visibility ─── */}
        {/* In the app only Pro boosts (no payment) are offered — store rules */}
        {(!isNativeApp || IS_PRO) && (<>
        <div className="up-section">
          <div 
            className="up-section-header" 
            style={{ cursor: 'pointer', borderBottom: isBoostExpanded ? '1px solid var(--color-border)' : 'none', paddingBottom: isBoostExpanded ? '16px' : '0', marginBottom: isBoostExpanded ? '24px' : '0' }}
            onClick={() => setIsBoostExpanded(!isBoostExpanded)}
          >
            <div className="flex items-center gap-sm flex-1">
              <div className="up-section-icon"><Rocket size={16} /></div>
              <div className="flex flex-col">
                <h3>Boost Visibility</h3>
                <span className="text-xs text-secondary mt-[2px] font-normal">Optional • Increase marketplace exposure</span>
              </div>
            </div>
            <ChevronDown 
              size={20} 
              className="text-secondary" 
              style={{ transform: isBoostExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.3s ease' }} 
            />
          </div>
          
          <AnimatePresence>
            {isBoostExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
                style={{ overflow: 'hidden' }}
              >
                <div className="pt-xs">
                  <div className="up-boost-grid">
                    {BOOST_PLANS.map(plan => {
                      const isSelected = selectedBoost === plan.id;
                      return (
                        <div 
                          key={plan.id}
                          className={`up-boost-card ${isSelected ? 'selected' : ''} ${plan.recommended ? 'recommended' : ''}`}
                          onClick={() => setSelectedBoost(plan.id)}
                        >
                          {plan.recommended && <div className="up-boost-badge">Recommended</div>}
                          <div className="up-boost-radio">
                            <div className="radio-inner"></div>
                          </div>
                          <div className="up-boost-content">
                            <h4 className="up-boost-title">{plan.title}</h4>
                            <p className="up-boost-desc">{plan.desc}</p>
                          </div>
                          <div className="up-boost-price">
                            {plan.price === 0 ? 'Free' : IS_PRO ? 'Pro pack' : formatEur(plan.price)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        </>)}

        {/* ─── Footer Actions ─── */}
        <div className="up-footer" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            {publishError && (
              <span className="text-danger text-sm font-medium flex items-center gap-xs">
                <AlertCircle size={16} /> {publishError}
              </span>
            )}
          </div>
          <button 
            type="submit" 
            className="btn btn-primary btn-lg min-w-[200px]" 
            disabled={isSubmitting || isFileUploading || atProductLimit}
            style={!canPublish ? { filter: 'grayscale(100%)', opacity: 0.7, cursor: 'pointer' } : {}}
          >
            {isFileUploading
              ? 'Uploading file…'
              : isSubmitting
              ? 'Publishing…'
              : selectedBoost === 'none'
              ? 'Publish Product'
              : IS_PRO
              ? 'Publish & use 1 Pro boost'
              : `Publish & Pay ${formatEur(BOOST_PLANS.find(p => p.id === selectedBoost).price)}`
            }
          </button>
        </div>
      </form>
    </div>
  );
}
