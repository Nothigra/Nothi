import { useState, useRef, useCallback, useEffect } from 'react';
import { shrinkImage } from '../../utils/mediaHelpers';
import { User, Palette, Globe, Monitor, Layers, Check, CheckCircle2, Loader2, XCircle, Camera, Bell, ShieldCheck } from 'lucide-react';
import NotificationPrefs from '../../components/v2/NotificationPrefs';
import TwoFactor from '../../components/v2/TwoFactor';
import { resolveCustomTheme, THEME_PRESETS } from '../../utils/themeUtils';
import AppearancePanel from '../../components/settings/AppearancePanel';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useCurrency } from '../../context/CurrencyContext';
import { SOFTWARE_LIST, CURRENCY_LIST, STYLE_LIST } from '../../lib/seed';
import * as accountStore from '../../lib/accountStore';
import Input from '../../components/ui/Input';
import Textarea from '../../components/ui/Textarea';
import { supabase, isMockMode, withTimeoutSafety, invokeFunction } from '../../lib/supabase';
import './DashboardPages.css';
import { Link, useSearchParams } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { isNativeApp, tap } from '../../lib/native';
import { useScreenTitle } from '../../lib/screenTitle';
import { useTranslation } from 'react-i18next';
import { languages } from '../../config/i18n';
import useS from '../../lib/useS';
import tx from '../../lib/tx';

export default function DashboardSettings() {
  const { profile, updateProfile } = useAuth();
  const { setTheme, setPreviewCustom } = useTheme();
  const { currency, changeCurrency } = useCurrency();
  const { i18n } = useTranslation();
  const sv = useS();
  const curLang = (i18n.language || 'en').split('-')[0];
  
  const [activeTab, setActiveTab] = useState(() => new URLSearchParams(window.location.search).get('tab') || 'profile');
  // App: one section per screen (?section=profile), with a list of sections first
  const [searchParams] = useSearchParams();
  const appSection = isNativeApp ? searchParams.get('section') : null;
  useScreenTitle('/dashboard/settings', appSection ? ({ profile: 'Public profile', software: 'Software', style: 'Style', theme: 'Appearance', currency: 'Currency' }[appSection] || null) : null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState(null);

  // the whole custom palette: page, cards, text, buttons, highlight
  const savedCustom = profile?.custom_theme ? resolveCustomTheme(profile.custom_theme) : null;
  const [customColors, setCustomColors] = useState(() => savedCustom || { ...THEME_PRESETS[0].colors });
  const [draftTheme, setDraftTheme] = useState(profile?.custom_theme ? 'custom' : (profile?.theme || 'light'));
  const [draftCurrency, setDraftCurrency] = useState(profile?.currency || 'USD');
  const hasChangesRef = useRef(false);

  const [username, setUsername] = useState(profile?.username || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [avatarPreview, setAvatarPreview] = useState(profile?.avatar_url || '');
  const avatarInputRef = useRef(null);
  const [showFollowerCount, setShowFollowerCount] = useState(profile?.shop_settings?.show_follower_count || false);
  const [usernameStatus, setUsernameStatus] = useState('idle');
  const debounceRef = useRef(null);

  const [selectedSoftware, setSelectedSoftware] = useState(profile?.software || []);
  const [selectedStyle, setSelectedStyle] = useState(profile?.style || []);
  const [isEditingTheme, setIsEditingTheme] = useState(false);

  const hasChanges = 
    isEditingTheme ||
    username !== (profile?.username || '') ||
    bio !== (profile?.bio || '') ||
    avatarPreview !== (profile?.avatar_url || '') ||
    showFollowerCount !== (profile?.shop_settings?.show_follower_count || false) ||
    JSON.stringify(selectedSoftware) !== JSON.stringify(profile?.software || []) ||
    JSON.stringify(selectedStyle) !== JSON.stringify(profile?.style || []) ||
    draftCurrency !== (profile?.currency || 'USD') ||
    draftTheme !== (profile?.custom_theme ? 'custom' : profile?.theme || 'light') ||
    (draftTheme === 'custom' && JSON.stringify(customColors) !== JSON.stringify(savedCustom));

  useEffect(() => {
    hasChangesRef.current = hasChanges;
  }, [hasChanges]);

  useEffect(() => {
    if (profile && !hasChangesRef.current) {
      setUsername(profile.username || '');
      setBio(profile.bio || '');
      if (!avatarPreview) setAvatarPreview(profile.avatar_url || '');
      setSelectedSoftware(profile.software || []);
      setSelectedStyle(profile.style || []);
      if (profile.custom_theme) setCustomColors(resolveCustomTheme(profile.custom_theme));
    }
  }, [profile?.id, profile?.custom_theme]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (hasChangesRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // leaving the page without saving puts the saved theme / currency back.
  // Only on leave: running this on every profile change undid a fresh save.
  const leaveRef = useRef({});
  useEffect(() => {
    leaveRef.current = { profile, setTheme, changeCurrency, setPreviewCustom };
  });
  useEffect(() => {
    return () => {
      const { profile: p, setTheme: st, changeCurrency: cc, setPreviewCustom: sp } = leaveRef.current;
      if (hasChangesRef.current && p) {
        st(p.custom_theme ? 'custom' : (p.theme || 'light'));
        cc(p.currency || 'USD');
      }
      if (sp) sp(null);
    };
  }, []);

  const checkUsername = useCallback((value) => {
    if (!value || value.length < 3) { setUsernameStatus('idle'); return; }
    if (!/^[a-zA-Z0-9_-]+$/.test(value)) { setUsernameStatus('invalid'); return; }
    if (value.toLowerCase() === profile?.username?.toLowerCase()) { setUsernameStatus('idle'); return; }

    setUsernameStatus('checking');
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      const taken = accountStore.isUsernameTaken(value, profile?.id);
      setUsernameStatus(taken ? 'taken' : 'available');
    }, 400);
  }, [profile?.username, profile?.id]);

  const handleAvatarChange = (e) => {
    const picked = e.target.files?.[0];
    if (picked) {
      const uploadAvatar = async () => {
        try {
          // A profile photo is never shown larger than ~160px: upload a small copy
          const file = await shrinkImage(picked, 512);
          let safeType = file.type || 'image/jpeg';
          if (!['image/jpeg', 'image/png', 'image/webp'].includes(safeType)) {
            safeType = 'image/jpeg';
          }
          if (isMockMode) {
            // No real upload target in mock mode — just preview the local file
            await new Promise(r => setTimeout(r, 400));
            setAvatarPreview(URL.createObjectURL(file));
            return;
          }

          const data = await invokeFunction('generate-upload-url', {
            folder: 'avatars', 
            filename: file.name || 'avatar.jpg', 
            contentType: safeType,
            fileSize: file.size
          });

          const { uploadUrl, publicUrl } = data;
          
          await new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('PUT', uploadUrl, true);
            xhr.setRequestHeader('Content-Type', safeType);
            xhr.onload = () => {
              if (xhr.status >= 200 && xhr.status < 300) {
                resolve();
              } else {
                reject(new Error(`S3 Upload failed with status ${xhr.status}`));
              }
            };
            xhr.onerror = () => reject(new Error('Network error during upload'));
            xhr.send(file);
          });

          setAvatarPreview(publicUrl);
        } catch (err) {
          console.error("Avatar upload failed:", err);
        }
      };
      uploadAvatar();
    }
  };

  const handleUsernameChange = (e) => {
    const value = e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20);
    setUsername(value);
    checkUsername(value);
  };

  const toggleSoftware = (sw) => {
    setSelectedSoftware(prev => 
      prev.includes(sw) ? prev.filter(i => i !== sw) : [...prev, sw]
    );
  };

  const toggleStyle = (st) => {
    setSelectedStyle(prev => 
      prev.includes(st) ? prev.filter(i => i !== st) : [...prev, st]
    );
  };


  const handleSaveChanges = async () => {
    setIsSaving(true);
    const updates = {
      username: username.toLowerCase(),
      bio,
      avatar_url: avatarPreview,
      shop_settings: {
        ...(profile?.shop_settings || {}),
        show_follower_count: showFollowerCount
      },
      software: selectedSoftware,
      style: selectedStyle,
      currency: draftCurrency,
      theme: draftTheme === 'custom' ? (profile?.theme || 'light') : draftTheme
    };
    
    if (draftTheme === 'custom') {
      updates.custom_theme = { ...customColors };
      updates.theme = 'custom';
    } else {
      updates.custom_theme = null;
    }

    try {
      const res = await updateProfile(updates);
      setIsSaving(false);
      if (res && res.error) {
        setSaveMsg({ type: 'error', text: 'Failed to save settings.' });
      } else {
        setSaveMsg({ type: 'success', text: 'All changes saved successfully!' });
        setTimeout(() => setSaveMsg(null), 3000);
        hasChangesRef.current = false; setIsEditingTheme(false);
        setPreviewCustom(null);
      }
    } catch (err) {
      console.error(err);
      setIsSaving(false);
      setSaveMsg({ type: 'error', text: 'An unexpected error occurred.' });
    }
  };

  const handleDiscard = () => {
    if (profile) {
      setUsername(profile.username || '');
      setBio(profile.bio || '');
      setAvatarPreview(profile.avatar_url || '');
      setShowFollowerCount(profile.shop_settings?.show_follower_count || false);
      setSelectedSoftware(profile.software || []);
      setSelectedStyle(profile.style || []);
      
      const pTheme = profile.custom_theme ? 'custom' : (profile.theme || 'light');
      setDraftTheme(pTheme);
      setTheme(pTheme);
      
      const pCurr = profile.currency || 'USD';
      setDraftCurrency(pCurr);
      changeCurrency(pCurr);
      
      setCustomColors(savedCustom || { ...THEME_PRESETS[0].colors });
      setPreviewCustom(null);
      
      hasChangesRef.current = false; setIsEditingTheme(false);
    }
  };

  // light / dark / my colours: tried live on the whole site
  const handleThemeChange = (newTheme) => {
    setDraftTheme(newTheme);
    if (newTheme === 'custom') setPreviewCustom(customColors);
    else setPreviewCustom(null);
    setTheme(newTheme);
  };

  const handleCurrencyChange = (code) => {
    setDraftCurrency(code);
    changeCurrency(code); // preview live
  };

  const handleCustomColors = (next) => {
    setCustomColors(next);
    setDraftTheme('custom');
    setPreviewCustom(next);
    setTheme('custom');
  };

  const handleTabClick = (tabId) => {
    setActiveTab(tabId);
  };
  const tabs = [
    { id: 'profile', label: sv('set.tab.profile'), icon: User, hint: sv('set.hint.profile') },
    { id: 'software', label: sv('set.tab.software'), icon: Monitor, hint: sv('set.hint.software') },
    { id: 'style', label: sv('set.tab.style'), icon: Layers, hint: sv('set.hint.style') },
    { id: 'theme', label: sv('set.tab.theme'), icon: Palette, hint: sv('set.hint.theme') },
    { id: 'currency', label: sv('set.tab.currency'), icon: Globe, hint: sv('set.hint.currency') },
    { id: 'notifications', label: sv('set.tab.notifications'), icon: Bell, hint: sv('set.hint.notifications') },
    { id: 'security', label: sv('set.tab.security'), icon: ShieldCheck, hint: sv('set.hint.security') },
  ];
  const currentTab = appSection || activeTab;

  if (isNativeApp && !appSection) {
    return (
      <div className="app-page">
        <section className="app-group">
          <div className="app-group-card">
            {tabs.map(({ id, label, icon: Icon, hint }) => (
              <Link key={id} to={`/dashboard/settings?section=${id}`} className="app-row app-row-2l" onClick={() => tap()}>
                <span className="app-row-icon"><Icon size={18} /></span>
                <span className="app-row-label">{label}<small>{hint}</small></span>
                <ChevronRight size={18} className="app-row-chev" />
              </Link>
            ))}
          </div>
        </section>
        <p className="app-version">{tx('Signed in as {{who}}', { who: profile?.email || profile?.username })}</p>
      </div>
    );
  }

  return (
    <div className={`dashboard-page pb-2xl ${appSection ? 'settings-app-section' : ''}`}>
      <div className="dashboard-page-header">
        <div>
          <h1 className="dashboard-title">{tx('Settings')}</h1>
          <p className="dashboard-subtitle">{tx('Manage your account preferences and store details.')}</p>
        </div>
      </div>

      {saveMsg && (
        <div style={{
          padding: '16px',
          borderRadius: 'var(--radius-lg)',
          backgroundColor: saveMsg.type === 'error' ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)',
          color: saveMsg.type === 'error' ? '#ef4444' : '#10b981',
          display: 'flex', alignItems: 'center', gap: '12px',
          fontSize: '14px', marginBottom: '24px',
          border: `1px solid ${saveMsg.type === 'error' ? 'rgba(239,68,68,0.2)' : 'rgba(16,185,129,0.2)'}`
        }}>
          {saveMsg.type === 'error' ? <XCircle size={20} /> : <CheckCircle2 size={20} />}
          <span className="font-medium">{saveMsg.text}</span>
        </div>
      )}

      <div className="settings-layout" style={{ display: 'flex', gap: '32px', alignItems: 'flex-start' }}>
        <div className="settings-tabs">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                className={`settings-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => handleTabClick(tab.id)}
              >
                <Icon size={18} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="settings-content" style={{ flex: 1, minWidth: 0 }}>
          {currentTab === 'profile' && (
            <div className="settings-card m-0">
              <div className="card-header pb-md border-b border-border">
                <h3 className="card-title text-lg">{tx('Public Profile')}</h3>
                <p className="text-sm text-secondary mt-xs">{tx('This information will be displayed publicly on your store page.')}</p>
              </div>
              <div className="card-body pt-xl">
                
                <div className="form-group mb-xl max-w-md">
                  <label className="text-sm font-bold block mb-sm">{tx('Profile Picture')}</label>
                  <div className="flex items-center gap-md">
                    <div className="relative w-24 h-24 rounded-full overflow-hidden border-2 border-border bg-bg-tertiary flex-shrink-0 flex items-center justify-center">
                      {avatarPreview ? (
                        <img src={avatarPreview} alt={tx('Avatar Preview')} className="w-full h-full object-cover" />
                      ) : (
                        <User size={32} className="text-secondary" />
                      )}
                    </div>
                    <div className="flex flex-col gap-sm">
                      <button 
                        className="btn btn-outline btn-sm flex items-center justify-center gap-xs"
                        onClick={() => avatarInputRef.current?.click()}
                      >
                        <Camera size={14} /> {tx('Upload Image')}
                      </button>
                      <input 
                        type="file" 
                        hidden 
                        ref={avatarInputRef} 
                        onChange={handleAvatarChange} 
                        accept="image/*" 
                      />
                      <p className="text-xs text-secondary">{tx('Recommended: 400x400px JPEG/PNG')}</p>
                      {avatarPreview && avatarPreview !== profile?.avatar_url && (
                        <button 
                          className="text-xs text-red-500 text-left hover:underline"
                          onClick={() => setAvatarPreview(profile?.avatar_url || '')}
                        >
                          {tx('Remove unsaved image')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="form-group mb-xl max-w-2xl">
                  <Input
                    label={tx('Username')}
                    prefix="@"
                    value={username}
                    onChange={handleUsernameChange}
                    maxLength={20}
                  />
                  <div className="mt-sm text-sm h-5">
                    {usernameStatus === 'checking' && (
                      <span className="text-secondary flex items-center gap-xs">
                        <Loader2 size={14} className="spin" /> {tx('Checking availability...')}
                      </span>
                    )}
                    {usernameStatus === 'available' && (
                      <span className="text-success flex items-center gap-xs">
                        <CheckCircle2 size={14} /> {tx('Username available')}
                      </span>
                    )}
                    {usernameStatus === 'taken' && (
                      <span className="text-error flex items-center gap-xs">
                        <XCircle size={14} /> {tx('Username already taken')}
                      </span>
                    )}
                    {usernameStatus === 'invalid' && (
                      <span className="text-error flex items-center gap-xs">
                        <XCircle size={14} /> {tx('Letters, numbers, underscores, dashes only')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="form-group mb-xl max-w-2xl">
                  <Textarea
                    label={tx('Bio')}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder={tx('Tell your customers about yourself and your work...')}
                    maxLength={200}
                    minRows={4}
                  />
                </div>

                <div className="form-group mb-xl max-w-2xl border border-border rounded-lg p-md">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-sm">{tx('Show Follower Count')}</h4>
                      <p className="text-xs text-secondary mt-xs">{tx('Display your follower count publicly on your store page header.')}</p>
                    </div>
                    <button 
                      className={`relative w-12 h-6 rounded-full transition-colors ${showFollowerCount ? 'bg-accent' : 'bg-bg-tertiary'}`}
                      onClick={() => setShowFollowerCount(!showFollowerCount)}
                    >
                      <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${showFollowerCount ? 'left-7' : 'left-1'}`} />
                    </button>
                  </div>
                </div>

                
              </div>
            </div>
          )}

          {currentTab === 'software' && (
            <div className="settings-card m-0">
              <div className="card-header pb-md border-b border-border">
                <h3 className="card-title text-lg">{tx('Software Preferences')}</h3>
                <p className="text-sm text-secondary mt-xs">{tx('Select the tools you use. Your marketplace feed will be tailored to these selections.')}</p>
              </div>
              <div className="card-body pt-xl">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-md mb-xl">
                  {SOFTWARE_LIST.map((sw) => {
                    const swName = typeof sw === 'string' ? sw : sw.name;
                    const isSelected = selectedSoftware.includes(swName);
                    return (
                      <button
                        key={swName}
                        className={`flex items-center justify-between p-md border rounded-lg transition-all ${isSelected ? 'border-accent bg-accent-subtle text-accent font-medium shadow-sm' : 'border-border bg-bg-card text-secondary hover:border-tertiary'}`}
                        onClick={() => toggleSoftware(swName)}
                      >
                        <span>{swName}</span>
                        {isSelected && <Check size={16} />}
                      </button>
                    );
                  })}
                </div>
                
              </div>
            </div>
          )}

          {currentTab === 'style' && (
            <div className="settings-card m-0">
              <div className="card-header pb-md border-b border-border">
                <h3 className="card-title text-lg">{tx('Style Preferences')}</h3>
                <p className="text-sm text-secondary mt-xs">{tx('Select your editing styles. Your marketplace feed will be tailored to these selections.')}</p>
              </div>
              <div className="card-body pt-xl">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-md mb-xl">
                  {STYLE_LIST.map((st) => {
                    const stName = typeof st === 'string' ? st : st.name;
                    const isSelected = selectedStyle.includes(stName);
                    return (
                      <button
                        key={stName}
                        className={`flex items-center justify-between p-md border rounded-lg transition-all ${isSelected ? 'border-accent bg-accent-subtle text-accent font-medium shadow-sm' : 'border-border bg-bg-card text-secondary hover:border-tertiary'}`}
                        onClick={() => toggleStyle(stName)}
                      >
                        <span>{stName}</span>
                        {isSelected && <Check size={16} />}
                      </button>
                    );
                  })}
                </div>
                
              </div>
            </div>
          )}

          {currentTab === 'theme' && (
            <AppearancePanel
              mode={draftTheme}
              colors={customColors}
              onMode={handleThemeChange}
              onColors={handleCustomColors}
              onEditing={() => setIsEditingTheme(true)}
            />
          )}

          {currentTab === 'notifications' && <NotificationPrefs />}
          {currentTab === 'security' && <TwoFactor />}

          {currentTab === 'currency' && (
            <div className="settings-card m-0">
              <div className="card-header pb-md border-b border-border">
                <h3 className="card-title text-lg">{sv('set.langTitle')}</h3>
                <p className="text-sm text-secondary mt-xs">{sv('set.langText')}</p>
              </div>
              <div className="card-body pt-xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-md mb-xl">
                  {languages.map((l) => {
                    const on = curLang === l.code;
                    return (
                      <button key={l.code} type="button" aria-pressed={on}
                        className={`flex items-center gap-md p-md border rounded-lg transition-all ${on ? 'border-accent bg-accent-subtle shadow-sm' : 'border-border bg-bg-card hover:border-tertiary'}`}
                        onClick={() => i18n.changeLanguage(l.code)}>
                        <span className="w-10 h-10 rounded-full flex-center text-lg bg-bg-tertiary" aria-hidden="true">{l.flag}</span>
                        <span className={`text-left flex-1 font-bold ${on ? 'text-accent' : 'text-primary'}`}>{l.name}</span>
                        {on && <CheckCircle2 size={20} className="text-accent" />}
                      </button>
                    );
                  })}
                </div>
                <h4 className="font-bold mb-xs">{sv('set.curTitle')}</h4>
                <p className="text-sm text-secondary mb-md">{sv('set.curText')}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-md">
                  {CURRENCY_LIST.map((curr) => {
                    const isSelected = currency === curr.code;
                    return (
                      <button
                        key={curr.code}
                        className={`flex items-center gap-md p-md border rounded-lg transition-all ${isSelected ? 'border-accent bg-accent-subtle shadow-sm' : 'border-border bg-bg-card hover:border-tertiary'}`}
                        onClick={() => handleCurrencyChange(curr.code)}
                      >
                        <div className={`w-10 h-10 rounded-full flex-center font-bold text-lg ${isSelected ? 'bg-accent text-on-accent' : 'bg-bg-tertiary text-primary'}`}>
                          {curr.symbol}
                        </div>
                        <div className="text-left flex-1">
                          <div className={`font-bold ${isSelected ? 'text-accent' : 'text-primary'}`}>{curr.code}</div>
                          <div className="text-xs text-secondary">{curr.name}</div>
                        </div>
                        {isSelected && <CheckCircle2 size={20} className="text-accent" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
              </div></div>
      {hasChanges && (
        <div className="fixed bottom-0 left-0 right-0 p-md pointer-events-none" style={{ zIndex: 60 }}>
          <div className="mx-auto max-w-[600px] bg-bg-card/90 backdrop-blur-xl border border-border p-md rounded-2xl shadow-2xl flex items-center justify-between pointer-events-auto">
            <div className="flex flex-col">
              <span className="font-bold text-sm">{tx('Unsaved Changes')}</span>
              <span className="text-xs text-secondary">{tx('You have modified your settings')}</span>
            </div>
            <div className="flex gap-md">
              <button 
                className="btn btn-secondary px-lg rounded-full"
                onClick={handleDiscard}
                disabled={isSaving}
              >
                Discard
              </button>
              <button 
                className="btn btn-primary px-lg rounded-full"
                onClick={handleSaveChanges}
                disabled={isSaving || usernameStatus === 'taken' || username.length < 3 || usernameStatus === 'invalid'}
              >
                {isSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
