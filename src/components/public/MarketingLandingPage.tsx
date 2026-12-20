import React, { useEffect, useState } from 'react';
import {
  Sparkles, ArrowRight, ShieldCheck, Zap, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight,
  Building2, ShoppingCart, Stethoscope, Car, Globe, CreditCard,
  Menu, X, ExternalLink, Play, Layers, Users, Lock, Unlock, Smartphone, Camera, QrCode, Download
} from 'lucide-react';
import { AiSalesAgentWidget } from './AiSalesAgentWidget';
import { PublicSmartTimetableSimulator } from './PublicSmartTimetableSimulator';
import { PublicSchoolFinanceSimulator } from './PublicSchoolFinanceSimulator';
import { EduAiAvatar } from '../common/EduAiAvatar';
import {
  EDUCATION_MODULES_ORDER,
  ENTERPRISE_MODULES_ORDER,
  MODULE_LANDING_CATALOG,
  ModuleSlug,
  SHOWCASE_MODULES_ORDER
} from './moduleLandingCatalog';
import { getModuleIcon } from './ModuleLandingPage';

export interface MarketingLandingPageProps {
  onOpenStore?: () => void;
  onLogin?: () => void;
  onBookDemo?: (moduleContext?: 'general' | ModuleSlug) => void;
  onLaunchSimulator?: (role: any, modId: string) => void;
  onRegister?: (modId: string) => void;
  onOpenModule?: (slug: ModuleSlug) => void;
}

const MODULE_BANNER_IMAGES: Partial<Record<ModuleSlug, string>> = {
  finance: '/showcase/modules/finance.jpg',
  transport: '/showcase/modules/transport.jpg',
  academics: '/showcase/modules/academics.jpg',
  library: '/showcase/modules/library.jpg',
  inventory: '/showcase/modules/inventory.jpg',
  attendance: '/showcase/modules/attendance.jpg',
  hr_payroll: '/showcase/modules/hr_payroll.jpg',
  parent_portal: '/showcase/modules/parent_portal.jpg',
  alumni: '/showcase/modules/alumni.jpg',
  retail: '/showcase/modules/retail.jpg',
  ds: '/showcase/modules/ds.jpg',
  his: '/showcase/modules/his.jpg',
  property: '/showcase/modules/property.jpg',
  coop: '/showcase/modules/coop.jpg',
  fuel: '/showcase/modules/fuel.jpg',
  autoservice: '/showcase/modules/autoservice.jpg',
  showroom: '/showcase/modules/showroom.jpg',
  legal: '/showcase/modules/legal.jpg',
  civil: '/showcase/modules/civil.jpg',
  logistics: '/showcase/modules/logistics.jpg',
  tourism: '/showcase/modules/tourism.jpg',
  community: '/showcase/modules/community.jpg',
  campaign: '/showcase/modules/campaign.jpg',
};

const BANNER_GRADIENTS: Record<string, string> = {
  indigo: 'from-indigo-100 via-violet-50 to-sky-100',
  amber: 'from-amber-100 via-orange-50 to-yellow-100',
  emerald: 'from-emerald-100 via-teal-50 to-mint-50',
  sky: 'from-sky-100 via-cyan-50 to-indigo-100',
  violet: 'from-violet-100 via-purple-50 to-fuchsia-100',
  rose: 'from-rose-100 via-pink-50 to-amber-100',
};

const MODULE_CARD_STYLES: Record<string, { badge: string; icon: string; hover: string }> = {
  indigo: {
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: 'bg-indigo-600 text-white',
    hover: 'hover:border-indigo-300 hover:shadow-indigo-950/5',
  },
  amber: {
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: 'bg-amber-500 text-white',
    hover: 'hover:border-amber-300 hover:shadow-amber-950/5',
  },
  violet: {
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
    icon: 'bg-violet-600 text-white',
    hover: 'hover:border-violet-300 hover:shadow-violet-950/5',
  },
  emerald: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: 'bg-emerald-600 text-white',
    hover: 'hover:border-emerald-300 hover:shadow-emerald-950/5',
  },
  sky: {
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    icon: 'bg-sky-600 text-white',
    hover: 'hover:border-sky-300 hover:shadow-sky-950/5',
  },
  rose: {
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: 'bg-rose-600 text-white',
    hover: 'hover:border-rose-300 hover:shadow-rose-950/5',
  },
};

const OTHER_SOLUTIONS = [
  {
    id: 'marketplace',
    title: 'Listfy Marketplace',
    desc: 'AI-powered commerce storefront for phones, vehicles, real estate & retail agencies.',
    icon: ShoppingCart,
    cta: 'Open Marketplace',
    actionType: 'store' as const,
  },
  {
    id: 'healthcare',
    title: 'Healthcare & Clinics',
    desc: 'OPD/IPD patient records, pharmacy stock, lab diagnostics, and SHA/NHIF billing.',
    icon: Stethoscope,
    cta: 'Book Health Demo',
    actionType: 'demo' as const,
  },
  {
    id: 'driving',
    title: 'Driving Schools',
    desc: 'NTSA curriculum tracking, practical lesson scheduling, instructor logs & student receipts.',
    icon: Car,
    cta: 'Book Driving Demo',
    actionType: 'demo' as const,
  },
  {
    id: 'property',
    title: 'Property & SACCOs',
    desc: 'Automated rent invoicing, tenant M-Pesa reconciliation, and SACCO member ledgers.',
    icon: Building2,
    cta: 'Book Enterprise Demo',
    actionType: 'demo' as const,
  },
];

export const MarketingLandingPage: React.FC<MarketingLandingPageProps> = ({
  onOpenStore,
  onLogin,
  onBookDemo,
  onRegister,
  onOpenModule,
}) => {
  const [modulesMenuOpen, setModulesMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [liveTicker, setLiveTicker] = useState(0);
  const [sandboxTab, setSandboxTab] = useState<'finance' | 'timetable'>('finance');
  const [moduleFilter, setModuleFilter] = useState<'all' | 'Education' | 'Enterprise'>('all');
  const [bannerSlide, setBannerSlide] = useState(0);
  const [bannerPaused, setBannerPaused] = useState(false);
  const [bannerTilt, setBannerTilt] = useState({ rx: 0, ry: 0 });

  const HERO_BANNER_SLIDES = [
    {
      id: 'school_os',
      badge: 'Flagship School OS',
      title: 'Zero-Leakage M-Pesa Fees, AI Timetables & CBC Reports',
      subtitle: 'Reconcile Paybill & Bank feeds in seconds, scan vouchers with AI, and run every department from one unified cloud.',
      gradient: 'from-slate-950 via-indigo-950 to-slate-900',
      accentText: 'text-indigo-300',
      badgeClass: 'bg-indigo-500/20 border-indigo-400/30 text-indigo-200',
      primaryCta: 'Explore Finance',
      primaryModule: 'finance' as ModuleSlug,
      secondaryCta: 'Book Live Demo',
      image: '/showcase/modules/finance.jpg',
      metricTop: 'KES 4.82M',
      metricTopLabel: 'Auto-Reconciled Today',
      metricBottom: '0 Clashes • 1,840 Lessons Solved',
      tag: 'CPA Audit-Ready',
    },
    {
      id: 'event_photos',
      badge: 'New • Studio OS + Cloud Vault + Team',
      title: 'Event Photo Studio OS: Cloud Vault, SMS, Team & Prints',
      subtitle: '100 GB M-Pesa Cloud Vault, Selfie Face Search, Auto-SMS alerts, Staff Roles & Payroll, Partner Print Labs, and instant NCBA payouts.',
      gradient: 'from-slate-950 via-rose-950 to-indigo-950',
      accentText: 'text-rose-300',
      badgeClass: 'bg-rose-500/20 border-rose-400/30 text-rose-200',
      primaryCta: 'Explore Studio OS',
      primaryModule: 'event_photos' as ModuleSlug,
      secondaryCta: 'Cloud Vault (KES 300/mo)',
      secondaryHref: typeof window !== 'undefined' && ['www.eduai.co.ke', 'eduai.co.ke', 'www.edual.co.ke', 'edual.co.ke'].includes(window.location.hostname.toLowerCase()) ? 'https://portal.eduai.co.ke/?view=cloud-vault' : '/?view=cloud-vault',
      image: '/showcase/photos/african-wedding.jpg',
      fannedPhotos: [
        '/showcase/photos/african-wedding.jpg',
        '/showcase/photos/african-graduation.jpg',
        '/showcase/photos/african-beach-holiday.jpg',
      ],
      metricTop: 'KES 300/mo',
      metricTopLabel: '100 GB M-Pesa Cloud Vault',
      metricBottom: 'Selfie AI • Auto-SMS • Team & Payroll',
      tag: 'Studio OS',
    },
    {
      id: 'transport_biometrics',
      badge: 'Safety & Fleet Command',
      title: 'Live School Bus GPS & Face ID Biometric Gate Alerts',
      subtitle: 'Parents receive instant WhatsApp & SMS notifications on bus boarding, drop-off, and school gate check-in.',
      gradient: 'from-slate-950 via-emerald-950 to-slate-900',
      accentText: 'text-emerald-300',
      badgeClass: 'bg-emerald-500/20 border-emerald-400/30 text-emerald-200',
      primaryCta: 'Explore Transport',
      primaryModule: 'transport' as ModuleSlug,
      secondaryCta: 'Biometric Gate',
      secondaryModule: 'attendance' as ModuleSlug,
      image: '/showcase/modules/transport.jpg',
      metricTop: 'Bus KDG 412B',
      metricTopLabel: '38 / 38 Students Verified',
      metricBottom: 'Parent Arrival SMS Sent ✓',
      tag: 'Real-Time GPS',
    },
    {
      id: 'enterprise_suite',
      badge: `${SHOWCASE_MODULES_ORDER.length} Connected Verticals`,
      title: 'Beyond Schools: Hospitals, Property, Retail POS & SACCOs',
      subtitle: 'Deploy SHA-ready Healthcare (HIS), Property Rent Ledgers, Driving Schools, Cooperatives, and Retail Agencies.',
      gradient: 'from-slate-950 via-violet-950 to-slate-900',
      accentText: 'text-violet-300',
      badgeClass: 'bg-violet-500/20 border-violet-400/30 text-violet-200',
      primaryCta: 'Healthcare (HIS)',
      primaryModule: 'his' as ModuleSlug,
      secondaryCta: 'Browse All Modules',
      secondaryHref: '#modules',
      image: '/showcase/modules/his.jpg',
      metricTop: `${SHOWCASE_MODULES_ORDER.length}+ Modules`,
      metricTopLabel: 'One Unified Platform',
      metricBottom: 'Multi-Branch • M-Pesa & NCBA Ready',
      tag: 'Enterprise Cloud',
    },
  ];

  useEffect(() => {
    if (bannerPaused) return;
    const id = window.setInterval(() => {
      setBannerSlide(prev => (prev + 1) % HERO_BANNER_SLIDES.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, [bannerPaused, HERO_BANNER_SLIDES.length]);

  const activeSlide = HERO_BANNER_SLIDES[bannerSlide];

  const visibleModuleSlugs: ModuleSlug[] =
    moduleFilter === 'Education'
      ? EDUCATION_MODULES_ORDER
      : moduleFilter === 'Enterprise'
        ? ENTERPRISE_MODULES_ORDER
        : SHOWCASE_MODULES_ORDER;

  useEffect(() => {
    const id = window.setInterval(() => setLiveTicker(t => (t + 1) % 5), 2600);
    return () => window.clearInterval(id);
  }, []);

  const handleModuleClick = (slug: ModuleSlug) => {
    setModulesMenuOpen(false);
    setMobileMenuOpen(false);
    if (onOpenModule) {
      onOpenModule(slug);
      return;
    }
    if (slug === 'transport') {
      window.location.href = 'https://transport.eduai.co.ke';
      return;
    }
    window.history.pushState({}, '', `/${slug}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const liveActivityFeed = [
    { module: 'Finance', color: 'text-indigo-600 bg-indigo-50', title: 'M-Pesa Paybill KES 22,500', detail: 'Auto-matched to ADM 2041 • Official Receipt Stamped' },
    { module: 'Transport', color: 'text-amber-700 bg-amber-50', title: 'Bus KDG 412B • Zone A', detail: '38 Students Boarded • Parent OTP Enrollment Verified' },
    { module: 'Academics', color: 'text-violet-700 bg-violet-50', title: 'AI Timetable Solved', detail: '1,840 Weekly Lessons Scheduled • 0 Teacher Clashes' },
    { module: 'Biometrics', color: 'text-sky-700 bg-sky-50', title: 'Gate Face ID Check-In', detail: 'Arrival SMS sent to Parent • Staff Payroll Synced' },
    { module: 'Event Photos', color: 'text-rose-700 bg-rose-50', title: 'Graduation Gallery • 5 Photos Paid', detail: 'M-Pesa KES 400 Confirmed • Clean HD Links Delivered' },
    { module: 'Cloud Vault', color: 'text-indigo-700 bg-indigo-50', title: 'Studio Pro 250 GB Vault Activated', detail: 'Paid via M-Pesa KES 750 • Branded Client Gallery Locked' },
    { module: 'Studio Team', color: 'text-emerald-700 bg-emerald-50', title: 'Wedding RAWs Handed Off to Editor', detail: 'Auto-SMS Sent • Production Queue & Payroll Updated' },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans antialiased selection:bg-indigo-100 selection:text-indigo-900">
      {/* ── Sticky Modern SaaS Navbar ── */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-xl border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <a
            href="#top"
            className="flex items-center gap-2.5 group shrink-0"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center shadow-md shadow-indigo-500/20">
              <EduAiAvatar size={26} />
            </div>
            <div className="leading-tight">
              <span className="font-black text-base tracking-tight text-slate-950 block">
                EduAI<span className="text-indigo-600">.co.ke</span>
              </span>
              <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400 block">
                Intelligent School OS
              </span>
            </div>
          </a>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {/* Modules Mega-Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setModulesMenuOpen(true)}
              onMouseLeave={() => setModulesMenuOpen(false)}
            >
              <button
                type="button"
                onClick={() => setModulesMenuOpen(v => !v)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition-colors inline-flex items-center gap-1"
              >
                <span>Modules</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${modulesMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {modulesMenuOpen && (
                <div className="absolute left-0 top-full pt-2 w-[740px]">
                  <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl shadow-slate-900/10 p-5 grid grid-cols-2 gap-5 max-h-[75vh] overflow-y-auto">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600 mb-2.5 px-2">
                        Education Suite ({EDUCATION_MODULES_ORDER.length})
                      </p>
                      <div className="space-y-1">
                        {EDUCATION_MODULES_ORDER.map((slug) => {
                          const mod = MODULE_LANDING_CATALOG[slug];
                          const st = MODULE_CARD_STYLES[mod.accentColor];
                          return (
                            <button
                              key={slug}
                              type="button"
                              onClick={() => handleModuleClick(slug)}
                              className="w-full p-2.5 rounded-2xl hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-all text-left flex items-center gap-3 group"
                            >
                              <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${st.icon}`}>
                                {getModuleIcon(slug, 'w-4 h-4')}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-black text-slate-900 group-hover:text-indigo-600 flex items-center gap-1">
                                  <span className="truncate">{mod.shortName}</span>
                                  <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                                </p>
                                <p className="text-[10px] text-slate-500 truncate">{mod.tagline}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="border-l border-slate-100 pl-4">
                      <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 mb-2.5 px-2">
                        Enterprise &amp; Industry ({ENTERPRISE_MODULES_ORDER.length})
                      </p>
                      <div className="space-y-1">
                        {ENTERPRISE_MODULES_ORDER.map((slug) => {
                          const mod = MODULE_LANDING_CATALOG[slug];
                          const st = MODULE_CARD_STYLES[mod.accentColor];
                          return (
                            <button
                              key={slug}
                              type="button"
                              onClick={() => handleModuleClick(slug)}
                              className="w-full p-2.5 rounded-2xl hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-all text-left flex items-center gap-3 group"
                            >
                              <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${st.icon}`}>
                                {getModuleIcon(slug, 'w-4 h-4')}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-black text-slate-900 group-hover:text-indigo-600 flex items-center gap-1">
                                  <span className="truncate">{mod.shortName}</span>
                                  <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                                </p>
                                <p className="text-[10px] text-slate-500 truncate">{mod.tagline}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <a href="#modules" className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition-colors">
              Product Suite
            </a>
            <a href="#sandbox" className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition-colors">
              Live Sandbox
            </a>
            {onOpenStore && (
              <button
                type="button"
                onClick={onOpenStore}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition-colors"
              >
                Listfy Marketplace
              </button>
            )}
          </nav>

          {/* Desktop CTAs */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onLogin}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Portal Login
            </button>
            <button
              type="button"
              onClick={() => onBookDemo?.('general')}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-md shadow-indigo-500/20 transition-all inline-flex items-center gap-1.5"
            >
              <span>Book Demo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(v => !v)}
            className="md:hidden p-2 rounded-xl bg-slate-100 text-slate-700"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 shadow-lg">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Explore Modules</p>
            <div className="grid grid-cols-2 gap-2">
              {SHOWCASE_MODULES_ORDER.map((slug) => {
                const mod = MODULE_LANDING_CATALOG[slug];
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => handleModuleClick(slug)}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs font-bold text-slate-800 flex items-center gap-2"
                  >
                    {getModuleIcon(slug, 'w-4 h-4 text-indigo-600 shrink-0')}
                    <span className="truncate">{mod.shortName}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onLogin}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-black text-slate-800"
              >
                Portal Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onBookDemo?.('general');
                }}
                className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-black"
              >
                Book Demo
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ── Compact 3D-Tilt Interactive Showcase Banner Slider ── */}
      <section
        className="relative bg-slate-950 border-b border-slate-800/80 overflow-hidden"
        onMouseEnter={() => setBannerPaused(true)}
        onMouseLeave={() => { setBannerPaused(false); setBannerTilt({ rx: 0, ry: 0 }); }}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const x = (e.clientX - rect.left) / rect.width - 0.5;
          const y = (e.clientY - rect.top) / rect.height - 0.5;
          setBannerTilt({ rx: Number((-y * 8).toFixed(2)), ry: Number((x * 10).toFixed(2)) });
        }}
      >
        <div className={`relative bg-gradient-to-r ${activeSlide.gradient} transition-all duration-700`}>
          {/* Ambient 3D Glow Orbs */}
          <div className="absolute -top-20 -left-16 w-72 h-72 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 right-10 w-80 h-80 rounded-full bg-rose-500/15 blur-3xl pointer-events-none" />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center min-h-[210px]">
              {/* Left: Slide Copy & CTAs */}
              <div className="lg:col-span-7 space-y-3 text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-widest ${activeSlide.badgeClass}`}>
                    <Sparkles className="w-3 h-3" />
                    {activeSlide.badge}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    0{bannerSlide + 1} / 0{HERO_BANNER_SLIDES.length}
                  </span>
                </div>

                <h2 className="text-xl sm:text-2xl lg:text-[1.75rem] font-black text-white tracking-tight leading-tight">
                  {activeSlide.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-xl">
                  {activeSlide.subtitle}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleModuleClick(activeSlide.primaryModule)}
                    className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-950 text-xs font-black shadow-lg inline-flex items-center gap-1.5 transition-all active:scale-95"
                  >
                    <span>{activeSlide.primaryCta}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  {'secondaryHref' in activeSlide && activeSlide.secondaryHref ? (
                    <a
                      href={activeSlide.secondaryHref}
                      className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-black inline-flex items-center gap-1.5 transition-all"
                    >
                      <span>{activeSlide.secondaryCta}</span>
                    </a>
                  ) : 'secondaryModule' in activeSlide && activeSlide.secondaryModule ? (
                    <button
                      type="button"
                      onClick={() => handleModuleClick(activeSlide.secondaryModule!)}
                      className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-black inline-flex items-center gap-1.5 transition-all"
                    >
                      <span>{activeSlide.secondaryCta}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onBookDemo?.(activeSlide.primaryModule)}
                      className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-black inline-flex items-center gap-1.5 transition-all"
                    >
                      <span>{activeSlide.secondaryCta}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right: Interactive 3D-Tilted Stage */}
              <div className="lg:col-span-5 hidden sm:flex justify-center lg:justify-end" style={{ perspective: '1100px' }}>
                <div
                  className="relative w-full max-w-[400px] h-[190px] transition-transform duration-300 ease-out"
                  style={{
                    transform: `rotateX(${bannerTilt.rx}deg) rotateY(${bannerTilt.ry}deg)`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  {/* Back 3D Glass Shadow Plate */}
                  <div
                    className="absolute inset-2 rounded-2xl bg-gradient-to-tr from-indigo-500/30 to-rose-500/20 border border-white/15 blur-[1px]"
                    style={{ transform: 'translateZ(-24px) translateY(10px) scale(0.97)' }}
                  />

                  {/* Main 3D Showcase Surface */}
                  {'fannedPhotos' in activeSlide && activeSlide.fannedPhotos ? (
                    <div className="relative h-full w-full rounded-2xl bg-slate-900/80 border border-white/15 backdrop-blur-xl p-3 flex items-center justify-center gap-2.5 shadow-2xl overflow-hidden">
                      {activeSlide.fannedPhotos.map((src, idx) => (
                        <div
                          key={src}
                          className="relative w-28 h-36 rounded-xl overflow-hidden border border-white/20 shadow-xl transition-transform duration-500"
                          style={{
                            transform:
                              idx === 0
                                ? 'rotate(-7deg) translateY(4px)'
                                : idx === 2
                                  ? 'rotate(7deg) translateY(4px)'
                                  : 'scale(1.06) translateY(-4px)',
                          }}
                        >
                          <img src={src} alt="Event photo preview" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="relative h-full w-full rounded-2xl overflow-hidden border border-white/20 shadow-2xl bg-slate-900">
                      <img
                        src={activeSlide.image}
                        alt={activeSlide.title}
                        className="w-full h-full object-cover opacity-80"
                      />
                      <div className="absolute inset-0 bg-gradient-to-tr from-slate-950/85 via-slate-950/35 to-transparent" />
                      <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-950/75 backdrop-blur border border-white/15 text-[10px] font-black uppercase tracking-wider text-white">
                        {activeSlide.tag}
                      </div>
                    </div>
                  )}

                  {/* Floating 3D Foreground Metric Chip (Top-Right) */}
                  <div
                    className="absolute -top-3 -right-3 px-3 py-2 rounded-xl bg-white/95 text-slate-950 shadow-2xl border border-white/60 backdrop-blur"
                    style={{ transform: 'translateZ(36px)' }}
                  >
                    <p className="text-xs font-black leading-none">{activeSlide.metricTop}</p>
                    <p className="text-[9px] font-bold text-slate-500 mt-0.5">{activeSlide.metricTopLabel}</p>
                  </div>

                  {/* Floating 3D Foreground Status Pill (Bottom-Left) */}
                  <div
                    className="absolute -bottom-3 left-3 px-3 py-1.5 rounded-full bg-slate-900/95 text-emerald-300 border border-emerald-400/30 shadow-xl backdrop-blur text-[10px] font-black flex items-center gap-1.5"
                    style={{ transform: 'translateZ(28px)' }}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{activeSlide.metricBottom}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Slider Controls & Progress Dots */}
            <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5">
                {HERO_BANNER_SLIDES.map((sl, idx) => (
                  <button
                    key={sl.id}
                    type="button"
                    onClick={() => setBannerSlide(idx)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      bannerSlide === idx ? 'w-8 bg-white' : 'w-2 bg-white/30 hover:bg-white/55'
                    }`}
                    aria-label={`Show slide ${idx + 1}: ${sl.badge}`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setBannerSlide(prev => (prev - 1 + HERO_BANNER_SLIDES.length) % HERO_BANNER_SLIDES.length)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/10 transition-colors"
                  aria-label="Previous slide"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setBannerSlide(prev => (prev + 1) % HERO_BANNER_SLIDES.length)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/10 transition-colors"
                  aria-label="Next slide"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Modern Light SaaS Hero ── */}
      <section id="top" className="relative overflow-hidden bg-gradient-to-b from-indigo-50/60 via-white to-white border-b border-slate-100">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[380px] bg-gradient-to-r from-indigo-200/30 via-sky-200/20 to-emerald-200/30 blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-16 sm:pt-14 sm:pb-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6 text-left">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-indigo-200/80 shadow-sm text-xs font-black text-indigo-700">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>All-in-One AI Operating System for Modern Kenyan Schools</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[3.6rem] font-black tracking-tight text-slate-950 leading-[1.06]">
              Run Every School Department{' '}
              <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-600 bg-clip-text text-transparent">
                on Autopilot.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              From M-Pesa fee auto-reconciliation and AI-scanned payment vouchers to school transport GPS, barcode library control, store LPOs, CBC exams, and biometric gate alerts — adopt one module or unify your entire institution.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onBookDemo?.('general')}
                className="px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black shadow-lg shadow-indigo-500/25 transition-all inline-flex items-center gap-2"
              >
                <span>Book a Live Demo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#modules"
                className="px-6 py-3.5 rounded-2xl bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-sm font-black shadow-sm transition-all inline-flex items-center gap-2"
              >
                <Layers className="w-4 h-4 text-indigo-600" />
                <span>Explore All {SHOWCASE_MODULES_ORDER.length} Modules</span>
              </a>
            </div>

            {/* Trust Badges */}
            <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-bold text-slate-500">
              <span className="inline-flex items-center gap-1.5"><CreditCard className="w-4 h-4 text-emerald-600" /> Safaricom M-Pesa &amp; Bank Feeds</span>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-indigo-600" /> CBC &amp; 8-4-4 Compliant</span>
              <span className="inline-flex items-center gap-1.5"><Lock className="w-4 h-4 text-slate-600" /> CPA Audit-Ready Ledger</span>
            </div>
          </div>

          {/* Right: Live Unified School Operations Card */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-[2rem] border border-slate-200/90 shadow-2xl shadow-slate-900/5 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-xs font-black uppercase tracking-wider text-slate-900">Live School Pulse</span>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-black uppercase">6 Connected Modules</span>
              </div>

              <div className="space-y-2.5">
                {liveActivityFeed.map((ev, idx) => (
                  <div
                    key={ev.module}
                    className={`p-3.5 rounded-2xl border transition-all duration-500 ${
                      liveTicker === idx
                        ? 'bg-indigo-50/70 border-indigo-300 shadow-sm scale-[1.02]'
                        : 'bg-slate-50/70 border-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider ${ev.color}`}>
                        {ev.module}
                      </span>
                      <span className="text-[10px] font-bold text-emerald-600">Just now ✓</span>
                    </div>
                    <p className="text-xs font-black text-slate-900">{ev.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{ev.detail}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                <div className="p-2 rounded-xl bg-slate-50">
                  <p className="text-sm font-black text-indigo-600">99.9%</p>
                  <p className="text-[10px] font-bold text-slate-500">Cloud Uptime</p>
                </div>
                <div className="p-2 rounded-xl bg-slate-50">
                  <p className="text-sm font-black text-emerald-600">&lt; 5 sec</p>
                  <p className="text-[10px] font-bold text-slate-500">AI Automation</p>
                </div>
                <div className="p-2 rounded-xl bg-slate-50">
                  <p className="text-sm font-black text-slate-900">24 hrs</p>
                  <p className="text-[10px] font-bold text-slate-500">School Go-Live</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Flagship Modules Bento Grid (Clicks into Dedicated Landing Pages) ── */}
      <section id="modules" className="py-20 bg-slate-50/70 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-black uppercase tracking-widest">
                Modular Architecture • {SHOWCASE_MODULES_ORDER.length} Dedicated Product Pages
              </span>
              <h2 className="text-3xl sm:text-4xl font-black text-slate-950 tracking-tight">
                Click Any Module to Explore Full Features
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Every module has its own dedicated page with live workflow animations, role benefits, and standalone or full-suite onboarding.
              </p>
            </div>
            <div className="inline-flex bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs self-start">
              <button
                type="button"
                onClick={() => setModuleFilter('all')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all ${
                  moduleFilter === 'all' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({SHOWCASE_MODULES_ORDER.length})
              </button>
              <button
                type="button"
                onClick={() => setModuleFilter('Education')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all ${
                  moduleFilter === 'Education' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Education ({EDUCATION_MODULES_ORDER.length})
              </button>
              <button
                type="button"
                onClick={() => setModuleFilter('Enterprise')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all ${
                  moduleFilter === 'Enterprise' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Enterprise ({ENTERPRISE_MODULES_ORDER.length})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleModuleSlugs.map((slug) => {
              const mod = MODULE_LANDING_CATALOG[slug];
              const st = MODULE_CARD_STYLES[mod.accentColor];
              const bannerUrl = MODULE_BANNER_IMAGES[slug];
              const bannerGrad = BANNER_GRADIENTS[mod.accentColor] || BANNER_GRADIENTS.indigo;
              return (
                <div
                  key={slug}
                  onClick={() => handleModuleClick(slug)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleModuleClick(slug); }}
                  className={`bg-white rounded-[2rem] overflow-hidden border border-slate-200/90 shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col justify-between group ${st.hover}`}
                >
                  {/* 3D Isometric / Editorial Banner Header */}
                  <div className={`relative h-44 w-full overflow-hidden bg-gradient-to-br ${bannerGrad}`}>
                    {bannerUrl ? (
                      <img
                        src={bannerUrl}
                        alt={mod.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : slug === 'event_photos' ? (
                      <div className="w-full h-full grid grid-cols-3 gap-1 p-1.5 bg-slate-900">
                        <img src="/showcase/photos/african-wedding.jpg" alt="African Wedding" loading="lazy" className="w-full h-full object-cover rounded-lg group-hover:scale-105 transition-transform duration-500" />
                        <img src="/showcase/photos/african-graduation.jpg" alt="African Graduation" loading="lazy" className="w-full h-full object-cover rounded-lg group-hover:scale-105 transition-transform duration-500" />
                        <img src="/showcase/photos/african-beach-holiday.jpg" alt="Beach Holiday" loading="lazy" className="w-full h-full object-cover rounded-lg group-hover:scale-105 transition-transform duration-500" />
                      </div>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center relative">
                        <div className="absolute -top-8 -right-8 w-36 h-36 rounded-full bg-white/50 blur-2xl" />
                        <div className="absolute -bottom-8 -left-8 w-36 h-36 rounded-full bg-white/60 blur-2xl" />
                        <div className="relative flex items-center justify-center">
                          <div className="w-24 h-24 rounded-3xl bg-white/70 backdrop-blur-md border border-white shadow-xl -rotate-6 group-hover:rotate-0 group-hover:scale-110 transition-all duration-500 flex items-center justify-center">
                            <span className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-md ${st.icon}`}>
                              {getModuleIcon(slug, 'w-7 h-7')}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/35 via-black/10 to-transparent pointer-events-none" />
                    <span className={`absolute top-3 left-3 w-9 h-9 rounded-xl flex items-center justify-center shadow-md backdrop-blur ${st.icon}`}>
                      {getModuleIcon(slug, 'w-4 h-4')}
                    </span>
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur border border-white/60 text-slate-900 text-[9px] font-black uppercase tracking-wider shadow-sm">
                      {mod.badge}
                    </span>
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-lg font-black text-slate-950 group-hover:text-indigo-600 transition-colors">
                          {mod.name}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed line-clamp-3">
                          {mod.heroDescription}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        {mod.stats.slice(0, 2).map((s) => (
                          <div key={s.label} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                            <p className="text-xs font-black text-slate-900">{s.value}</p>
                            <p className="text-[10px] font-semibold text-slate-500 truncate">{s.label}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] font-mono font-bold text-slate-400">{mod.subdomain}</span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-black text-indigo-600 group-hover:translate-x-1 transition-transform">
                        <span>Explore Module</span>
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Featured New Launch: Open Event Photo Marketplace Spotlight ── */}
      <section className="py-20 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950 text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-rose-600/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 relative grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500/15 border border-rose-400/30 text-rose-300 text-[11px] font-black uppercase tracking-widest">
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />
              <span>All-in-One Photography Studio OS</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
              Event Photo Studio, Cloud Vault &amp; Team OS:{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-400 via-amber-300 to-emerald-300">
                Shoot, Store, Deliver, Manage Staff &amp; Get Paid.
              </span>
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Built for African wedding, graduation, commercial photographers &amp; Print Labs. Back up RAWs and deliver payment-locked galleries in our M-Pesa Cloud Vault (from KES 300/mo), automate client SMS reminders &amp; promos, manage shooters, editors &amp; print desk with role-based permissions and payroll, and sell soft copies + prints with instant NCBA payouts.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              {[
                { title: 'Studio Cloud Vault (KES 300/mo)', sub: '100 GB–2 TB RAW & HD storage, PIN lock & payment-gated links' },
                { title: 'Selfie Face Search & QR Galleries', sub: 'Guests snap a selfie to find & buy HD soft copies or prints' },
                { title: 'Automated Studio SMS & Promos', sub: 'Auto booking confirmations, reminders, vault links & broadcasts' },
                { title: 'Team Roles, Dispatch & Queue', sub: 'Shooter → Editor → Print Desk handoffs without sharing passwords' },
                { title: 'Staff Payroll & Owner-Only Cashout', sub: 'Per-shoot/photo/commission ledger; M-Pesa withdrawals locked to Owner' },
                { title: 'Print Studio (Photo Lab) Network', sub: 'Wholesale lab rates & uncompressed full-res batch forwarding' },
              ].map((item) => (
                <div key={item.title} className="p-3.5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur">
                  <p className="text-xs font-black text-white">{item.title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{item.sub}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleModuleClick('event_photos')}
                className="px-6 py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-rose-600/30 inline-flex items-center gap-2 transition-all"
              >
                <span>Explore Full Studio OS</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href={typeof window !== 'undefined' && ['www.eduai.co.ke', 'eduai.co.ke', 'www.edual.co.ke', 'edual.co.ke'].includes(window.location.hostname.toLowerCase()) ? 'https://portal.eduai.co.ke/?view=cloud-vault' : '/?view=cloud-vault'}
                className="px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-black shadow-lg shadow-emerald-500/20 inline-flex items-center gap-2 transition-all"
              >
                <span>Cloud Vault (KES 300/mo)</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href={typeof window !== 'undefined' && ['www.eduai.co.ke', 'eduai.co.ke', 'www.edual.co.ke', 'edual.co.ke'].includes(window.location.hostname.toLowerCase()) ? 'https://portal.eduai.co.ke/?view=photos' : '/?view=photos'}
                className="px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs sm:text-sm font-black inline-flex items-center gap-2 transition-all"
              >
                <Camera className="w-4 h-4 text-rose-300" />
                <span>Open Live Gallery</span>
              </a>
              <a
                href={typeof window !== 'undefined' && ['www.eduai.co.ke', 'eduai.co.ke', 'www.edual.co.ke', 'edual.co.ke'].includes(window.location.hostname.toLowerCase()) ? 'https://portal.eduai.co.ke/downloads/EduAI-Photo-Studio.apk' : '/downloads/EduAI-Photo-Studio.apk'}
                download="EduAI-Photo-Studio.apk"
                className="px-5 py-3.5 rounded-2xl bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-100 border border-indigo-400/30 text-xs sm:text-sm font-black inline-flex items-center gap-2 transition-all"
              >
                <img src="/photo_studio_icon_192.png" alt="EduAI Photos APK" className="w-5 h-5 rounded-md" />
                <span>Android App (.APK)</span>
              </a>
            </div>
          </div>

          {/* Animated Live Preview Card */}
          <div className="lg:col-span-6">
            {(() => {
              const stage = liveTicker % 4;
              const isUnlocked = stage >= 2;
              const frames = [
                { title: 'African Wedding', tag: 'Garden Ceremony', img: '/showcase/photos/african-wedding.jpg', bg: 'from-rose-500 via-pink-500 to-amber-400' },
                { title: 'Graduation Toss', tag: 'Campus Lawn', img: '/showcase/photos/african-graduation.jpg', bg: 'from-indigo-500 via-violet-500 to-fuchsia-500' },
                { title: 'Beach Holiday', tag: 'Diani Sunset', img: '/showcase/photos/african-beach-holiday.jpg', bg: 'from-emerald-500 via-teal-500 to-cyan-400' },
              ];
              return (
                <div className="rounded-[2rem] bg-white/10 backdrop-blur-xl border border-white/15 p-5 sm:p-6 shadow-2xl space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <span className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                      Live Flow Simulation
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-400/30 text-rose-200 text-[10px] font-black uppercase">
                      {stage === 0 ? '1. Auto-Watermark' : stage === 1 ? '2. QR & Bundle' : stage === 2 ? '3. M-Pesa Unlock' : '4. HD + NCBA Split'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    {frames.map((f, idx) => (
                      <div
                        key={f.title}
                        className={`relative aspect-[3/4] rounded-2xl overflow-hidden bg-gradient-to-br ${f.bg} transition-all duration-700 ${
                          stage === 1 && idx < 2 ? 'ring-2 ring-amber-300 scale-[1.03]' : ''
                        }`}
                      >
                        <img
                          src={f.img}
                          alt={f.title}
                          loading="lazy"
                          className={`w-full h-full object-cover transition-all duration-700 ${
                            isUnlocked ? 'scale-105 brightness-105' : 'scale-100 brightness-90'
                          }`}
                        />
                        <div
                          className={`absolute inset-0 flex flex-col items-center justify-center gap-3 -rotate-24 pointer-events-none transition-opacity duration-700 ${
                            isUnlocked ? 'opacity-0' : 'opacity-100'
                          }`}
                        >
                          <span className="text-[9px] font-black tracking-[0.2em] uppercase text-white/80 drop-shadow">EDUAI PHOTOS</span>
                          <span className="text-[9px] font-black tracking-[0.2em] uppercase text-white/80 drop-shadow">EDUAI PHOTOS</span>
                        </div>
                        <span
                          className={`absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center shadow transition-all duration-500 ${
                            isUnlocked ? 'bg-emerald-500 text-white scale-110' : 'bg-black/60 text-white'
                          }`}
                        >
                          {isUnlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        </span>
                        <div className="absolute bottom-0 inset-x-0 p-2 bg-gradient-to-t from-black/80 to-transparent">
                          <p className="text-[10px] font-black text-white truncate">{f.title}</p>
                          <p className="text-[8px] font-bold text-white/80 truncate">{isUnlocked ? 'Clean HD Unlocked' : f.tag}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-white/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-rose-300 shrink-0">
                        {stage === 0 ? <Lock className="w-4 h-4" /> : stage === 1 ? <QrCode className="w-4 h-4" /> : stage === 2 ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Download className="w-4 h-4 text-emerald-400" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-white truncate">
                          {stage === 0 && 'Originals locked in private vault'}
                          {stage === 1 && 'Guest scanned QR • 5-Photo Bundle (KES 400)'}
                          {stage === 2 && 'M-Pesa STK Paid • Watermark removed'}
                          {stage === 3 && '85% (KES 340) to Photographer • 15% Platform'}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {stage === 0 && 'Public gallery serves tiled watermarked previews only'}
                          {stage === 1 && 'Automatic bundle & full-album discounts applied'}
                          {stage === 2 && '72h signed download links delivered + phone recovery'}
                          {stage === 3 && 'Cash-out via shared NCBA M-Pesa payout tariff'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </section>

      {/* ── Interactive Live Sandbox Section ── */}
      <section id="sandbox" className="py-20 bg-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <span className="inline-inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black uppercase tracking-widest">
                Interactive Experience
              </span>
              <h2 className="text-3xl font-black text-slate-950 tracking-tight">
                Try EduAI Live — No Login Required
              </h2>
              <p className="text-sm text-slate-600">
                Test our School Finance M-Pesa billing engine or Zero-Conflict AI Timetable builder right inside this page.
              </p>
            </div>

            <div className="inline-flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200 self-start">
              <button
                type="button"
                onClick={() => setSandboxTab('finance')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                  sandboxTab === 'finance' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Play className="w-3.5 h-3.5" /> Finance &amp; M-Pesa Simulator
              </button>
              <button
                type="button"
                onClick={() => setSandboxTab('timetable')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                  sandboxTab === 'timetable' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Zap className="w-3.5 h-3.5" /> AI Timetable Simulator
              </button>
            </div>
          </div>

          <div className="rounded-[2rem] border border-slate-200 bg-slate-50/50 p-3 sm:p-6 shadow-sm overflow-hidden">
            {sandboxTab === 'finance' ? (
              <PublicSchoolFinanceSimulator onBookDemo={() => onBookDemo?.('finance')} />
            ) : (
              <PublicSmartTimetableSimulator onBookDemo={() => onBookDemo?.('academics')} />
            )}
          </div>
        </div>
      </section>

      {/* ── Extended Ecosystem (Listfy, Healthcare, Driving Schools, Property) ── */}
      <section className="py-16 bg-slate-50/70 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl">
            <span className="inline-block px-3 py-1 rounded-full bg-slate-200/70 text-slate-700 text-[10px] font-black uppercase tracking-widest">
              Extended EduAI Network
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight mt-2">
              Beyond Schools: Complete Enterprise &amp; Commerce Solutions
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {OTHER_SOLUTIONS.map((sol) => {
              const Icon = sol.icon;
              return (
                <div key={sol.id} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-indigo-600 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-black text-slate-900">{sol.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{sol.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (sol.actionType === 'store' && onOpenStore) onOpenStore();
                      else if (sol.id === 'healthcare') handleModuleClick('his');
                      else if (sol.id === 'driving') handleModuleClick('ds');
                      else if (sol.id === 'property') handleModuleClick('property');
                      else onBookDemo?.('general');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-black text-indigo-600 hover:text-indigo-700"
                  >
                    <span>{sol.actionType === 'store' ? sol.cta : 'Explore Module'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Final Conversion Banner ── */}
      <section className="py-20 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="rounded-[2.5rem] bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-700 text-white p-8 sm:p-14 text-center space-y-6 shadow-xl shadow-indigo-500/20">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/15 text-xs font-bold">
              <Users className="w-3.5 h-3.5" />
              <span>Dedicated Kenyan Onboarding &amp; WhatsApp Support</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
              Launch Your Digital School in 24 Hours
            </h2>
            <p className="text-sm sm:text-base text-indigo-100 max-w-2xl mx-auto">
              Start with Finance, School Transport, Library, Inventory, Academics, or Biometrics — and unlock additional modules anytime without migrating your data.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onBookDemo?.('general')}
                className="px-7 py-3.5 rounded-2xl bg-white hover:bg-indigo-50 text-indigo-700 text-sm font-black shadow-lg inline-flex items-center gap-2 transition-all"
              >
                <span>Schedule Free Demo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onRegister?.('education')}
                className="px-7 py-3.5 rounded-2xl bg-indigo-500/40 hover:bg-indigo-500/60 border border-white/25 text-white text-sm font-black transition-all"
              >
                Register Your Institution
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Clean Modern Footer ── */}
      <footer className="border-t border-slate-200 bg-slate-50 pt-14 pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-4 gap-10 pb-10 border-b border-slate-200">
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center">
                <EduAiAvatar size={22} />
              </div>
              <span className="font-black text-base text-slate-950">EduAI Automation Network</span>
            </div>
            <p className="text-xs text-slate-600 max-w-md leading-relaxed">
              Modern cloud ERP and AI automation built for Kenyan primary schools, high schools, TVETs, colleges, and enterprise organizations.
            </p>
            <div className="flex items-center gap-4 text-xs font-bold text-slate-500 pt-1">
              <span className="inline-flex items-center gap-1"><Globe className="w-3.5 h-3.5" /> eduai.co.ke</span>
              <span className="inline-flex items-center gap-1"><Smartphone className="w-3.5 h-3.5" /> Mobile &amp; Desktop Ready</span>
            </div>
          </div>

          <div>
            <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-900 mb-3">Education Modules</h4>
            <ul className="space-y-2 text-xs font-semibold text-slate-600">
              {EDUCATION_MODULES_ORDER.slice(0, 7).map((slug) => (
                <li key={slug}>
                  <button
                    type="button"
                    onClick={() => handleModuleClick(slug)}
                    className="hover:text-indigo-600 transition-colors"
                  >
                    {MODULE_LANDING_CATALOG[slug].shortName}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-900 mb-3">Quick Links</h4>
            <ul className="space-y-2 text-xs font-semibold text-slate-600">
              <li><button type="button" onClick={onLogin} className="hover:text-indigo-600">Portal Login</button></li>
              <li><button type="button" onClick={() => onBookDemo?.('general')} className="hover:text-indigo-600">Book a Demo</button></li>
              {onOpenStore && <li><button type="button" onClick={onOpenStore} className="hover:text-indigo-600">Listfy Marketplace</button></li>}
              <li><a href="https://transport.eduai.co.ke" className="hover:text-indigo-600">transport.eduai.co.ke</a></li>
            </ul>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 font-semibold">
          <span>© {new Date().getFullYear()} EduAI Automation Network. All rights reserved.</span>
          <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="w-3.5 h-3.5" /> All Systems Operational</span>
        </div>
      </footer>

      {/* Floating AI Sales Assistant */}
      <AiSalesAgentWidget onBookDemo={() => onBookDemo?.('general')} />
    </div>
  );
};
