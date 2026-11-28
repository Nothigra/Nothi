import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Search, Send, MessageSquare, ChevronLeft, Check, CheckCheck, Paperclip, Loader2, Download, FileText, Package, ExternalLink, X } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { messagingService as mockMessagingService } from '../lib/MessagingService';
import { getAccount, seedFakeConversationsIfEmpty } from '../lib/accountStore';
import { MOCK_PRODUCTS } from '../lib/seed';
import { getLocalizedString } from '../utils/i18nHelpers';
import { getUserPurchases } from '../api/productApi';
import { openAttachment, useAttachmentUrl } from '../lib/attachments';
import { notify } from '../components/common/ConfirmHost';
import { getUserMessages, groupMessagesIntoConversations, sendMessage as sendRealMessage, markMessagesAsRead as markRealRead, subscribeToMessages, uploadChatAttachment } from '../api/messageApi';
import './MessagesPage.css';

function Avatar({ who, size = 44, dot }) {
  return (
    <span className="mx-av" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {who?.avatar_url ? <img src={who.avatar_url} alt="" /> : (who?.username || 'U').charAt(0).toUpperCase()}
      {dot && <i className="mx-av-dot" aria-hidden="true" />}
    </span>
  );
}

/* Chat files are private: the picture is shown through a short-lived signed link. */
function AttachmentImage({ url, ...rest }) {
  const src = useAttachmentUrl(url);
  return src ? <img src={src} {...rest} /> : <div className="mx-img-wait" />;
}

export default function MessagesPage() {
  const { t, i18n } = useTranslation();
  const { user, profile, isMockMode } = useAuth();
  const location = useLocation();
  
  const baseLang = (i18n.language || 'en').split('-')[0];

  const [rawMessages, setRawMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  
  const [inputText, setInputText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [listFilter, setListFilter] = useState('all'); // all | unread | buyers | sellers
  const inputRef = useRef(null);
  
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const fileInputRef = useRef(null);

  const [isMobileView, setIsMobileView] = useState(false);
  const [showChatMobile, setShowChatMobile] = useState(false);

  const messagesEndRef = useRef(null);

  // Responsive handling
  useEffect(() => {
    const checkMobile = () => setIsMobileView(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Fetch messages and subscribe to real-time events
  useEffect(() => {
    if (!user) return;
    
    if (isMockMode) {
      seedFakeConversationsIfEmpty(user.id);
      const fetchMock = () => {
        setConversations(mockMessagingService.getUserConversations(user.id));
      };
      fetchMock();
      const unsub = mockMessagingService.subscribe(fetchMock);
      return unsub;
    }

    let isMounted = true;

    async function fetchMessages() {
      const msgs = await getUserMessages(user.id);
      if (isMounted) {
        setRawMessages(msgs);
        setConversations(groupMessagesIntoConversations(msgs, user.id));
      }
    }
    fetchMessages();

    // Setup realtime subscription
    const unsubscribe = subscribeToMessages(user.id, (payload) => {
      // Re-fetch everything on change for simplicity, or we could patch `rawMessages`
      fetchMessages();
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [user, isMockMode]);

  // Handle auto-select from location state
  useEffect(() => {
    if (!location.state || !user) return;

    if (location.state.activeChatId && conversations.length > 0) {
      setActiveChatId(location.state.activeChatId);
      window.history.replaceState({}, document.title);
    } else if (location.state.startNewChat) {
      const { sellerId, productId, productTitle, sellerName } = location.state;
      
      const participants = [user.id, sellerId].sort().join('_');
      const expectedId = `${participants}_${productId || 'general'}`;
      
      const existingConv = conversations.find(c => c.id === expectedId);
      
      if (existingConv) {
        setActiveChatId(existingConv.id);
        window.history.replaceState({}, document.title);
      } else {
        // Create draft if it doesn't exist yet, protecting against strict mode duplicate renders
        setConversations(prev => {
          if (prev.some(c => c.id === expectedId)) return prev;
          
          const draftConv = {
            id: expectedId,
            partnerId: sellerId,
            partner: { username: sellerName || 'Seller' },
            productId: productId,
            productTitle: productTitle || 'Product',
            productSellerId: sellerId,
            messages: [],
            unreadCount: 0,
            lastMessage: '',
            updatedAt: new Date().toISOString()
          };
          
          return [draftConv, ...prev];
        });
        setActiveChatId(expectedId);
        window.history.replaceState({}, document.title);
      }
    }
  }, [location.state, conversations, user]);

  // Handle active chat selection
  useEffect(() => {
    if (activeChatId && user) {
      if (isMockMode) {
        mockMessagingService.markAsRead(activeChatId, user.id);
      } else {
        const activeConv = conversations.find(c => c.id === activeChatId);
        if (activeConv && activeConv.unreadCount > 0) {
          markRealRead(user.id, activeConv.partnerId, activeConv.productId).then(() => {
            // Optimistically clear unread locally
            setConversations(prev => prev.map(c => c.id === activeChatId ? { ...c, unreadCount: 0 } : c));
          });
        }
      }
      if (isMobileView) setShowChatMobile(true);
    }
  }, [activeChatId, user, isMobileView, isMockMode, conversations]);

  const activeChat = conversations.find(c => c.id === activeChatId);
  const activeMessages = isMockMode 
    ? (activeChatId ? mockMessagingService.getMessages(activeChatId) : []) 
    : (activeChat ? activeChat.messages : []);

  // phone app: inside a conversation the tab bar steps aside for the message box
  useEffect(() => {
    document.body.classList.toggle('mx-chat-open', isMobileView && showChatMobile);
    return () => document.body.classList.remove('mx-chat-open');
  }, [isMobileView, showChatMobile]);

  // Auto-scroll: to the bottom when the chat opens or a message arrives
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [rawMessages, activeChatId, activeMessages.length]);

  // the message box grows with the text (up to 6 lines)
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  }, [inputText, activeChatId]);

  const handleAttachmentUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeChatId || !user || !activeChat) return;

    // Optional: add some frontend validation
    if (file.size > 25 * 1024 * 1024) {
      notify('File is too large. Maximum size is 25MB.');
      return;
    }

    try {
      setIsUploadingAttachment(true);
      
      const type = file.type.startsWith('image/') ? 'image' : 'file';
      const { publicUrl } = await uploadChatAttachment(file);
      
      // Immediately send as a message
      const tempId = 'temp-' + Date.now();
      const contentFallback = type === 'image' ? '[Image]' : `[File] ${file.name}`;
      
      const tempMsg = {
        id: tempId,
        sender_id: user.id,
        receiver_id: activeChat.partnerId,
        product_id: activeChat.productId,
        content: contentFallback,
        attachment_url: publicUrl,
        attachment_type: type,
        created_at: new Date().toISOString(),
        sender: { username: profile?.username || 'You', avatar_url: profile?.avatar_url },
        receiver: activeChat.partner,
        product: { title: activeChat.productTitle }
      };

      setRawMessages(prev => [...prev, tempMsg]);
      setConversations(prev => groupMessagesIntoConversations([...rawMessages, tempMsg], user.id));

      if (isMockMode) {
        mockMessagingService.sendMessage(activeChatId, user.id, contentFallback); // Doesn't support attachments natively but prevents crash
      } else {
        const res = await sendRealMessage({
          senderId: user.id,
          receiverId: activeChat.partnerId,
          productId: activeChat.productId,
          content: contentFallback,
          attachmentUrl: publicUrl,
          attachmentType: type
        });
        
        if (!res.success) throw new Error('Failed to send attachment message');
      }
    } catch (err) {
      console.error('Attachment upload failed:', err);
      notify(err.message || 'Failed to upload attachment');
    } finally {
      setIsUploadingAttachment(false);
      // Reset input
      e.target.value = '';
    }
  };

  const handleSendMessage = async () => {
    if (!inputText.trim() || !activeChatId || !user) return;
    
    const text = inputText.trim();
    setInputText('');
    
    if (isMockMode) {
      mockMessagingService.sendMessage(activeChatId, user.id, text);
      return;
    }

    if (!activeChat) return;

    // Optimistic UI update
    const tempId = 'temp-' + Date.now();
    const tempMsg = {
      id: tempId,
      sender_id: user.id,
      receiver_id: activeChat.partnerId,
      product_id: activeChat.productId,
      content: text,
      created_at: new Date().toISOString(),
      sender: { username: profile?.username || 'You', avatar_url: profile?.avatar_url },
      receiver: activeChat.partner,
      product: { title: activeChat.productTitle }
    };

    setRawMessages(prev => [...prev, tempMsg]);
    setConversations(prev => groupMessagesIntoConversations([...rawMessages, tempMsg], user.id));

    const res = await sendRealMessage({
      senderId: user.id,
      receiverId: activeChat.partnerId,
      productId: activeChat.productId,
      content: text
    });

    if (!res.success) {
      // Revert optimistic update
      setRawMessages(prev => prev.filter(m => m.id !== tempId));
      setConversations(prev => groupMessagesIntoConversations(rawMessages.filter(m => m.id !== tempId), user.id));
    }
  };

  const getPartnerInfo = (conv) => {
    if (!isMockMode) return conv.partner || { username: 'Unknown User' };
    const isBuyer = conv.buyerId === user.id;
    const partnerId = isBuyer ? conv.sellerId : conv.buyerId;
    return getAccount(partnerId) || { username: 'Unknown User' };
  };

  const getProductInfo = (conv) => {
    if (!isMockMode) return { title: conv.productTitle, seller_id: conv.productSellerId };
    
    let p = MOCK_PRODUCTS.find(p => p.id === conv.productId);
    if (!p) {
      const seller = getAccount(conv.sellerId);
      if (seller) p = seller.products.find(prod => prod.id === conv.productId);
    }
    return p || { title: 'Unknown Product' };
  };

  const activePartner = activeChat ? getPartnerInfo(activeChat) : null;
  const activeProduct = activeChat ? getProductInfo(activeChat) : null;

  const [hasPurchased, setHasPurchased] = useState(true);

  // Verify purchase before allowing chat
  useEffect(() => {
    async function verifyPurchase() {
      if (!activeChat || !user) return;
      
      if (isMockMode) {
        const isBuyer = activeChat.buyerId === user.id;
        if (!isBuyer) return setHasPurchased(true);
        const hasIt = profile?.purchases?.includes(activeChat.productId);
        setHasPurchased(!!hasIt);
        return;
      }

      // Real mode: Check if user is the seller
      const isSeller = activeProduct && (activeProduct.seller_id === profile?.id || activeProduct.creator_id === profile?.id);
      if (isSeller) {
        setHasPurchased(true);
        return;
      }

      // If not the seller, verify purchase
      const purchases = await getUserPurchases(user.id, false);
      const hasBought = (purchases || []).some(p => p.product_id === activeChat.productId);
      setHasPurchased(hasBought);
    }
    verifyPurchase();
  }, [activeChat, activeProduct, user, profile, isMockMode]);

  const unreadOf = (c) => (isMockMode
    ? (c.buyerId === user.id ? c.unreadCountBuyer : c.unreadCountSeller)
    : c.unreadCount) || 0;
  // am I the buyer in this conversation? (the other person is then the seller)
  const iAmBuyer = (c) => {
    if (isMockMode) return c.buyerId === user.id;
    const prod = getProductInfo(c);
    return prod.seller_id !== profile?.id && prod.creator_id !== profile?.id;
  };
  const titleOf = (product) => (typeof product.title === 'string' ? product.title : getLocalizedString(product.title, baseLang));

  // Filter conversations
  const filteredConversations = conversations.filter(c => {
    if (listFilter === 'unread' && !unreadOf(c)) return false;
    if (listFilter === 'buyers' && iAmBuyer(c)) return false;
    if (listFilter === 'sellers' && !iAmBuyer(c)) return false;
    if (!searchQuery) return true;
    const partner = getPartnerInfo(c);
    const product = getProductInfo(c);
    const q = searchQuery.toLowerCase();
    const pName = partner.username?.toLowerCase() || '';
    const prodName = (titleOf(product) || '').toLowerCase();
    const msgText = c.lastMessage?.toLowerCase() || '';
    return pName.includes(q) || prodName.includes(q) || msgText.includes(q);
  });
  const totalUnread = conversations.reduce((n, c) => n + unreadOf(c), 0);

  const locale = i18n.language || undefined;
  const dayKey = (d) => new Date(d).toDateString();
  const shortTime = (d) => {
    if (!d) return '';
    const date = new Date(d);
    const now = new Date();
    const diffDays = Math.floor((new Date(now.toDateString()) - new Date(date.toDateString())) / 86400000);
    if (diffDays === 0) return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    if (diffDays === 1) return t('messages.yesterday', 'Yesterday');
    if (diffDays < 7) return date.toLocaleDateString(locale, { weekday: 'short' });
    return date.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  };
  const dayLabel = (d) => {
    const date = new Date(d);
    const diffDays = Math.floor((new Date(new Date().toDateString()) - new Date(date.toDateString())) / 86400000);
    if (diffDays === 0) return t('messages.today', 'Today');
    if (diffDays === 1) return t('messages.yesterday', 'Yesterday');
    return date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  };

  // ready-made first messages, shown in an empty conversation
  const starters = activeChat
    ? (iAmBuyer(activeChat)
      ? [t('messages.s1', 'Hi! I have a question about this product.'), t('messages.s2', 'Is it compatible with my version?'), t('messages.s3', 'Thanks, it works great!')]
      : [t('messages.s4', 'Thanks for your purchase!'), t('messages.s5', 'Let me know if you need any help.'), t('messages.s6', 'An update is coming soon.')])
    : [];

  const FILTERS = [
    { id: 'all', label: t('messages.fAll', 'All') },
    { id: 'unread', label: t('messages.fUnread', 'Unread') },
    { id: 'buyers', label: t('messages.fBuyers', 'Buyers') },
    { id: 'sellers', label: t('messages.fSellers', 'Sellers') },
  ];

  const showList = !isMobileView || !showChatMobile;
  const showChat = !isMobileView || showChatMobile;

  return (
    <div className="mx">
      <div className="mx-panel">

        {/* ── conversation list ── */}
        {showList && (
          <aside className="mx-list" aria-label={t('nav.messages', 'Messages')}>
            <div className="mx-list-h">
              <h1>{t('nav.messages', 'Messages')}{totalUnread > 0 && <span className="mx-count">{totalUnread}</span>}</h1>
              <label className="mx-search">
                <Search size={17} aria-hidden="true" />
                <input
                  type="search"
                  placeholder={t('messages.search', 'Search a person, a product, a message')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button type="button" onClick={() => setSearchQuery('')} aria-label={t('common.close', 'Close')}><X size={15} /></button>
                )}
              </label>
              <div className="mx-filters" role="tablist">
                {FILTERS.map((f) => (
                  <button key={f.id} type="button" role="tab" aria-selected={listFilter === f.id} onClick={() => setListFilter(f.id)}>
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mx-items">
              {conversations.length === 0 ? (
                <div className="mx-empty">
                  <span className="mx-empty-ic"><MessageSquare size={26} /></span>
                  <b>{t('messages.noneTitle', 'No conversations yet')}</b>
                  <p>{t('messages.noneText', 'When you write to a creator, or a buyer writes to you, it shows up here.')}</p>
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="mx-empty small">
                  <p>{searchQuery ? t('messages.noResults', 'No results for "{{q}}"', { q: searchQuery }) : t('messages.noneHere', 'Nothing here.')}</p>
                </div>
              ) : (
                filteredConversations.map((chat) => {
                  const partner = getPartnerInfo(chat);
                  const product = getProductInfo(chat);
                  const unread = unreadOf(chat);
                  const buyer = iAmBuyer(chat);
                  return (
                    <button
                      type="button"
                      key={chat.id}
                      className={`mx-item${activeChatId === chat.id ? ' on' : ''}${unread ? ' unread' : ''}`}
                      onClick={() => { setActiveChatId(chat.id); if (isMobileView) setShowChatMobile(true); }}
                    >
                      <Avatar who={partner} dot={unread > 0} />
                      <span className="mx-item-t">
                        <span className="mx-item-r1">
                          <b>{partner.username}</b>
                          <time>{shortTime(chat.updatedAt)}</time>
                        </span>
                        <span className="mx-item-r2">
                          <span className={`mx-role ${buyer ? 'seller' : 'buyer'}`}>{buyer ? t('messages.seller', 'Seller') : t('messages.buyer', 'Buyer')}</span>
                          <span className="mx-prod"><Package size={12} />{titleOf(product)}</span>
                        </span>
                        <span className="mx-item-r3">
                          <span className="mx-prev">{chat.lastMessage || t('messages.noMessages', 'No messages yet')}</span>
                          {unread > 0 && <span className="mx-unread">{unread}</span>}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </aside>
        )}

        {/* ── conversation ── */}
        {showChat && (
          <section className="mx-chat">
            {activeChat ? (
              <>
                <header className="mx-chat-h">
                  {isMobileView && (
                    <button type="button" className="mx-ic" onClick={() => setShowChatMobile(false)} aria-label={t('common.back', 'Back')}>
                      <ChevronLeft size={22} />
                    </button>
                  )}
                  <Avatar who={activePartner} size={42} />
                  <div className="mx-chat-who">
                    <b>{activePartner.username}</b>
                    <small>{iAmBuyer(activeChat) ? t('messages.sellerOf', 'Creator of this product') : t('messages.buyerOf', 'Bought this product')}</small>
                  </div>
                  {activePartner.username && (
                    <Link to={`/creator/${activePartner.username}`} className="btn btn-outline btn-sm mx-hide-sm">
                      {t('messages.profile', 'Profile')}
                    </Link>
                  )}
                </header>

                {/* what the conversation is about */}
                <div className="mx-about">
                  <span className="mx-thumb">
                    {activeProduct.images?.[0] ? <img src={activeProduct.images[0]} alt="" /> : <Package size={20} />}
                  </span>
                  <span className="mx-about-t">
                    <small>{t('messages.about', 'About')}</small>
                    <b>{titleOf(activeProduct)}</b>
                  </span>
                  {activeChat.productId && (
                    <Link to={`/product/${activeChat.productId}`} className="mx-about-l">
                      <span>{t('messages.viewProduct', 'View product')}</span><ExternalLink size={14} />
                    </Link>
                  )}
                </div>

                <div className="mx-msgs">
                  {activeMessages.length === 0 ? (
                    <div className="mx-start">
                      <Avatar who={activePartner} size={64} />
                      <b>{activePartner.username}</b>
                      <p>{t('messages.startText', 'This is the start of your conversation about {{p}}.', { p: titleOf(activeProduct) })}</p>
                    </div>
                  ) : (
                    activeMessages.map((msg, i) => {
                      const sender = isMockMode ? msg.senderId : msg.sender_id;
                      const isMe = sender === user.id;
                      const content = (isMockMode ? msg.text : msg.content) || '';
                      const timestamp = isMockMode ? msg.createdAt : msg.created_at;
                      const isRead = isMockMode ? msg.status === 'read' : !!msg.read_at;
                      const prev = activeMessages[i - 1];
                      const next = activeMessages[i + 1];
                      const prevSender = prev && (isMockMode ? prev.senderId : prev.sender_id);
                      const nextSender = next && (isMockMode ? next.senderId : next.sender_id);
                      const prevTime = prev && (isMockMode ? prev.createdAt : prev.created_at);
                      const nextTime = next && (isMockMode ? next.createdAt : next.created_at);
                      const newDay = !prev || dayKey(prevTime) !== dayKey(timestamp);
                      const first = newDay || prevSender !== sender || prev?.type === 'system';
                      const last = !next || nextSender !== sender || dayKey(nextTime) !== dayKey(timestamp) || next?.type === 'system';
                      const showText = !msg.attachment_type ||
                        (msg.attachment_type === 'image' && content !== '[Image]') ||
                        (msg.attachment_type === 'file' && !content.startsWith('[File] '));

                      return (
                        <div key={msg.id} className="mx-row-wrap">
                          {newDay && <div className="mx-day"><span>{dayLabel(timestamp)}</span></div>}
                          {msg.type === 'system' ? (
                            <div className="mx-sys"><span>{content}</span></div>
                          ) : (
                            <div className={`mx-row ${isMe ? 'me' : 'them'}${first ? ' first' : ''}${last ? ' last' : ''}`}>
                              {!isMe && (last ? <Avatar who={activePartner} size={30} /> : <span className="mx-av-sp" />)}
                              <div className="mx-bubble-col">
                                <div className="mx-bubble">
                                  {msg.attachment_type === 'image' && msg.attachment_url && (
                                    <a href="#" onClick={(e) => { e.preventDefault(); openAttachment(msg.attachment_url); }} className="mx-img">
                                      <AttachmentImage url={msg.attachment_url} alt="" />
                                    </a>
                                  )}
                                  {msg.attachment_type === 'file' && msg.attachment_url && (
                                    <a href="#" onClick={(e) => { e.preventDefault(); openAttachment(msg.attachment_url); }} className="mx-file">
                                      <FileText size={18} />
                                      <span>{content.startsWith('[File] ') ? content.replace('[File] ', '') : t('messages.file', 'File')}</span>
                                      <Download size={15} />
                                    </a>
                                  )}
                                  {showText && <span className="mx-text">{content}</span>}
                                </div>
                                {last && (
                                  <span className="mx-meta">
                                    {new Date(timestamp).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                                    {isMe && (isRead
                                      ? <CheckCheck size={14} className="mx-read" aria-label={t('messages.read', 'Read')} />
                                      : <Check size={14} aria-label={t('messages.sent', 'Sent')} />)}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {!hasPurchased ? (
                  <div className="mx-locked">
                    <MessageSquare size={22} />
                    <div>
                      <b>{t('messages.lockedTitle', 'Buy the product to write to the creator')}</b>
                      <p>{t('messages.lockedText', 'Messages are open once you own this product.')}</p>
                    </div>
                    {activeChat.productId && (
                      <Link to={`/product/${activeChat.productId}`} className="btn btn-primary btn-sm">{t('messages.viewProduct', 'View product')}</Link>
                    )}
                  </div>
                ) : (
                  <div className="mx-compose">
                    {activeMessages.length === 0 && (
                      <div className="mx-starters">
                        {starters.map((s) => (
                          <button key={s} type="button" onClick={() => { setInputText(s); inputRef.current?.focus(); }}>{s}</button>
                        ))}
                      </div>
                    )}
                    <div className="mx-box">
                      <input type="file" ref={fileInputRef} hidden onChange={handleAttachmentUpload} />
                      <button
                        type="button"
                        className="mx-ic"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingAttachment}
                        aria-label={t('messages.attach', 'Add a file')}
                        title={t('messages.attach', 'Add a file')}
                      >
                        {isUploadingAttachment ? <Loader2 size={20} className="spin" /> : <Paperclip size={20} />}
                      </button>
                      <textarea
                        ref={inputRef}
                        rows={1}
                        placeholder={isUploadingAttachment ? t('messages.uploading', 'Sending the file…') : t('messages.write', 'Write a message…')}
                        value={inputText}
                        disabled={isUploadingAttachment}
                        onChange={(e) => setInputText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            handleSendMessage();
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="mx-send"
                        onClick={handleSendMessage}
                        disabled={!inputText.trim()}
                        aria-label={t('messages.send', 'Send')}
                      >
                        <Send size={18} />
                      </button>
                    </div>
                    <small className="mx-hint">{t('messages.hint', 'Enter to send · Shift + Enter for a new line')}</small>
                  </div>
                )}
              </>
            ) : (
              <div className="mx-none">
                <span className="mx-empty-ic big"><MessageSquare size={34} /></span>
                <b>{t('messages.pickTitle', 'Your messages')}</b>
                <p>{t('messages.pickText', 'Pick a conversation on the left to read it and answer.')}</p>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
