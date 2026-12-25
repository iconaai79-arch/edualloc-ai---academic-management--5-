import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { apiService } from '../../services/apiService';
import { generateLayawayPlanNumber, parseLayawayNum } from '../../utils/retailLayawayUtils';
import { resolveRetailStoreKcbConfig } from '../../utils/retailKcbUtils';
import { generateRetailReceiptPdf } from '../../services/pdfService';
import { RetailInventoryItem, RetailStore, User, CafeMenuItem, RetailCustomer } from '../../types';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { printService, getPrinterConfig, savePrinterConfig, getBluetoothPrinters, PrinterConfig } from '../../services/printService';
import { RectangleStackIcon as Layers } from '../icons/RectangleStackIcon';

import { MagnifyingGlassIcon as Search } from '../icons/MagnifyingGlassIcon';
import { ShoppingCartIcon as ShoppingCart } from '../icons/ShoppingCartIcon';
import { UserIcon as UserIcon } from '../icons/UserIcon';
import { MapPinIcon as MapPin } from '../icons/MapPinIcon';
import { CalculatorIcon as Calculator } from '../icons/CalculatorIcon';
import { CurrencyIcon as DollarSign } from '../icons/CurrencyIcon';
import { TagIcon as Tag } from '../icons/TagIcon';
import { BanknotesIcon as HandCoins } from '../icons/BanknotesIcon';
import { ExclamationTriangleIcon as AlertCircle } from '../icons/ExclamationTriangleIcon';
import { PlusIcon as Plus } from '../icons/PlusIcon';
import { StoreIcon as Store } from '../icons/StoreIcon';
import { XIcon as X } from '../icons/XIcon';
import { CreditCardIcon as CreditCard } from '../icons/CreditCardIcon';
import { PrinterIcon as Printer } from '../icons/PrinterIcon';
import { CoffeeIcon as Coffee } from '../icons/CoffeeIcon';
import { ZapIcon as Zap } from '../icons/ZapIcon';
import { TargetIcon as Target } from '../icons/TargetIcon';
import { KcbIcon } from '../icons/KcbIcon';
import { MpesaIcon } from '../icons/MpesaIcon';
import { TruckIcon as Truck } from '../icons/TruckIcon';
import { PhoneIcon as Phone } from '../icons/PhoneIcon';
import { ArrowPathIcon as RefreshCw } from '../icons/ArrowPathIcon';
import { ShieldCheckIcon as ShieldCheck } from '../icons/ShieldCheckIcon';
import { CheckBadgeIcon } from '../icons/CheckBadgeIcon';

interface DualModePOSProps {
    institutionId: string;
    currentUser: User;
    isEducation?: boolean;
    lockedStoreId?: string | null;
    preSelectedUser?: User | null;
    onClearPreSelectedUser?: () => void;
}

// ─── Helper: extract the best available ID from any user object ───
function getStudentId(u: any): string {
    return (
        u?.admissionNumber ||
        u?.admission_number ||
        u?.staffId ||
        u?.staff_id ||
        u?.metadata?.admissionNumber ||
        u?.metadata?.admission_number ||
        u?.metadata?.staffId ||
        ''
    );
}

export function DualModePOS({ institutionId, currentUser, isEducation, lockedStoreId, preSelectedUser, onClearPreSelectedUser }: DualModePOSProps) {
    const [activeMode, setActiveMode] = useState<'shop' | 'field'>('shop');
    const [mobileActiveView, setMobileActiveView] = useState<'products' | 'cart'>('products');

    // ─── Shared Desktop Kiosk Mode, Inactivity Auto-Lock & Quick Cashier Switch ───
    const [activeCashier, setActiveCashier] = useState<User>(currentUser);
    useEffect(() => {
        setActiveCashier(currentUser);
    }, [currentUser?.id]);

    const roleLowPos = String(activeCashier?.role || '').toLowerCase();
    const isRetailCounterAgent = !isEducation && !['admin', 'super_admin', 'director', 'managing_director', 'owner'].includes(roleLowPos);

    const [isKioskMaximized, setIsKioskMaximized] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        const saved = localStorage.getItem(`eduai_pos_kiosk_${institutionId}`);
        if (saved !== null) return saved === '1';
        return isRetailCounterAgent && window.innerWidth >= 1024;
    });

    const [idleTimeoutSeconds, setIdleTimeoutSeconds] = useState<number>(() => {
        if (typeof window === 'undefined') return 180;
        const saved = Number(localStorage.getItem(`eduai_pos_idle_sec_${institutionId}`));
        return Number.isFinite(saved) && saved >= 0 ? saved : (isEducation ? 0 : 180); // Default 3 mins for retail POS
    });
    const [remainingIdleSec, setRemainingIdleSec] = useState<number>(idleTimeoutSeconds || 180);
    const [isPosLocked, setIsPosLocked] = useState<boolean>(false);
    const [posStaffList, setPosStaffList] = useState<User[]>([]);
    const [selectedSwitchUser, setSelectedSwitchUser] = useState<User | null>(null);
    const [unlockSecret, setUnlockSecret] = useState<string>('');
    const [unlockMode, setUnlockMode] = useState<'pin' | 'password'>('pin');
    const [unlockError, setUnlockError] = useState<string>('');
    const [isUnlocking, setIsUnlocking] = useState<boolean>(false);
    const [showSetPinModal, setShowSetPinModal] = useState<boolean>(false);
    const [newPosPin, setNewPosPin] = useState<string>('');
    const lastActivityRef = React.useRef<number>(Date.now());

    useEffect(() => {
        if (isEducation || !institutionId) return;
        apiService.fetchUsers(institutionId).then((allUsers) => {
            const staff = (allUsers || []).filter((u: any) => {
                const r = String(u?.role || '').toLowerCase();
                if (['student', 'parent', 'customer', 'client', 'guardian', 'alumni'].includes(r)) return false;
                if (lockedStoreId) {
                    const uStore = String(u.departmentId || u.department_id || '').trim();
                    const isDir = ['admin', 'super_admin', 'director', 'managing_director', 'owner', 'manager'].includes(r);
                    return isDir || !uStore || uStore === lockedStoreId;
                }
                return true;
            });
            setPosStaffList(staff);
        }).catch(() => {});
    }, [institutionId, lockedStoreId, isEducation]);

    const toggleKioskMaximized = () => {
        const next = !isKioskMaximized;
        setIsKioskMaximized(next);
        try { localStorage.setItem(`eduai_pos_kiosk_${institutionId}`, next ? '1' : '0'); } catch {}
        if (typeof document !== 'undefined') {
            if (next && document.documentElement.requestFullscreen && !document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(() => {});
            } else if (!next && document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
        }
    };

    const handleChangeIdleTimeout = (sec: number) => {
        setIdleTimeoutSeconds(sec);
        setRemainingIdleSec(sec);
        lastActivityRef.current = Date.now();
        try { localStorage.setItem(`eduai_pos_idle_sec_${institutionId}`, String(sec)); } catch {}
    };

    const handleFullPosLogout = () => {
        if (typeof document !== 'undefined' && document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
        }
        apiService.clearSession?.();
        try {
            localStorage.removeItem('eduai_session');
            localStorage.removeItem('eduai_user');
            localStorage.removeItem('eduai_token');
        } catch {}
        window.location.reload();
    };

    const handleSaveMyPosPin = async () => {
        const cleanPin = newPosPin.replace(/\D/g, '').slice(0, 4);
        if (cleanPin.length !== 4) {
            alert('Please enter a 4-digit numeric PIN.');
            return;
        }
        try {
            const updatedUser: any = {
                ...activeCashier,
                metadata: {
                    ...((activeCashier as any).metadata || {}),
                    posPin: cleanPin
                }
            };
            await apiService.saveModuleRecord('users', updatedUser);
            setActiveCashier(updatedUser);
            setPosStaffList(prev => prev.map(u => u.id === updatedUser.id ? updatedUser : u));
            setShowSetPinModal(false);
            setNewPosPin('');
            alert('Your 4-digit Quick POS PIN has been saved!');
        } catch (err: any) {
            alert(err?.message || 'Failed to save POS PIN.');
        }
    };

    const handleUnlockCashier = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedSwitchUser) {
            setUnlockError('Select your name first.');
            return;
        }
        if (!unlockSecret.trim()) {
            setUnlockError(unlockMode === 'pin' ? 'Enter your 4-digit PIN.' : 'Enter your password.');
            return;
        }
        setIsUnlocking(true);
        setUnlockError('');
        try {
            const savedPin = String((selectedSwitchUser as any)?.metadata?.posPin || '').trim();
            if (unlockMode === 'pin') {
                if (!savedPin) {
                    setUnlockError('No 4-digit PIN set for this user yet. Switch to "Password" tab to sign in.');
                    setIsUnlocking(false);
                    return;
                }
                if (unlockSecret.trim() !== savedPin) {
                    setUnlockError('Incorrect 4-digit PIN. Try again.');
                    setIsUnlocking(false);
                    return;
                }
                setActiveCashier(selectedSwitchUser);
                setIsPosLocked(false);
                setUnlockSecret('');
                lastActivityRef.current = Date.now();
                setRemainingIdleSec(idleTimeoutSeconds || 180);
            } else {
                const email = selectedSwitchUser.email;
                if (!email) {
                    setUnlockError('This user has no email configured.');
                    setIsUnlocking(false);
                    return;
                }
                const loginRes = await apiService.login(email, unlockSecret);
                if (!loginRes?.success || !loginRes.user) {
                    setUnlockError(loginRes?.error || loginRes?.message || 'Invalid password. Try again.');
                    setIsUnlocking(false);
                    return;
                }
                setActiveCashier(loginRes.user);
                setIsPosLocked(false);
                setUnlockSecret('');
                lastActivityRef.current = Date.now();
                setRemainingIdleSec(idleTimeoutSeconds || 180);
            }
        } catch (err: any) {
            setUnlockError(err?.message || 'Authentication failed. Check your PIN or password.');
        } finally {
            setIsUnlocking(false);
        }
    };

    // Printer State Configuration
    const [printerConfig, setPrinterConfig] = useState<PrinterConfig | null>(null);
    const [pairedPrinters, setPairedPrinters] = useState<{ name: string; address: string }[]>([]);
    const [showPrinterSettings, setShowPrinterSettings] = useState(false);
    const [isBluetoothLoading, setIsBluetoothLoading] = useState(false);

    useEffect(() => {
        setPrinterConfig(getPrinterConfig());
    }, []);

    const handleLoadBluetoothPrinters = async () => {
        setIsBluetoothLoading(true);
        try {
            const devices = await getBluetoothPrinters();
            setPairedPrinters(devices);
        } catch (e: any) {
            console.error("Bluetooth printers search failed:", e);
        } finally {
            setIsBluetoothLoading(false);
        }
    };

    const handlePrint = async () => {
        if (!receiptPdfUrl || !checkoutSuccess) return;

        const completeSaleData = {
            ...checkoutSuccess,
            id: checkoutSuccess.id || Date.now().toString(),
        };
        const actualInst = institution || { name: 'School Store', phoneNumber: '', email: '' };

        try {
            await printService.printReceipt({
                pdfBase64: receiptPdfUrl,
                saleData: completeSaleData,
                institution: actualInst,
                isEducation: isEducation || false
            });
        } catch (e: any) {
            alert(`Printing failed: ${e.message || e}`);
        }
    };
    const [activeStore, setActiveStore] = useState<RetailStore | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [products, setProducts] = useState<(RetailInventoryItem | CafeMenuItem)[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Cart state
    const [cart, setCart] = useState<{ item: RetailInventoryItem | CafeMenuItem, quantity: number, finalPrice: number }[]>([]);

    // Checkout state
    const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
    const [customerInfo, setCustomerInfo] = useState({ name: '', phone: '', email: '' });
    const [paymentMethod, setPaymentMethod] = useState<'kcb_stk' | 'mpesa' | 'cash' | 'card' | string>('kcb_stk');
    const [isProcessing, setIsProcessing] = useState(false);
    const [checkoutSuccess, setCheckoutSuccess] = useState<any>(null);
    const [receiptPdfUrl, setReceiptPdfUrl] = useState<string | null>(null);

    // Logistics & Carrier Charges state
    const [couriers, setCouriers] = useState<any[]>([]);
    const [deliveryRates, setDeliveryRates] = useState<any[]>([]);
    const [deliverySearchQuery, setDeliverySearchQuery] = useState('');
    const [includeCarrierCharges, setIncludeCarrierCharges] = useState(false);
    const [selectedDeliveryRateId, setSelectedDeliveryRateId] = useState<string>('');
    const [customCarrierName, setCustomCarrierName] = useState('');
    const [customDestination, setCustomDestination] = useState('');
    const [customCarrierFee, setCustomCarrierFee] = useState<string>('250');
    const [customEstimatedDays, setCustomEstimatedDays] = useState<string>('1');

    // KCB STK Push state
    const [stkPhone, setStkPhone] = useState('');
    const [stkState, setStkState] = useState<'idle' | 'initiating' | 'prompt_sent' | 'polling' | 'completed' | 'failed'>('idle');
    const [stkCheckoutRequestId, setStkCheckoutRequestId] = useState<string | null>(null);
    const [stkErrorMessage, setStkErrorMessage] = useState<string | null>(null);
    const [stkStatusMessage, setStkStatusMessage] = useState<string>('');
    const [stkCountdown, setStkCountdown] = useState<number>(120);
    const [isCheckingStatusManually, setIsCheckingStatusManually] = useState(false);
    const [manualMpesaCode, setManualMpesaCode] = useState<string>('');
    const [isManualMpesaModalOpen, setIsManualMpesaModalOpen] = useState(false);
    const stkPollingIntervalRef = useRef<any>(null);
    const stkSecondsLeftRef = useRef<number>(120);

    // Lipa Pole Pole / Layaway Installment state
    const [layawayDeposit, setLayawayDeposit] = useState<string>('');
    const [layawayDepositMethod, setLayawayDepositMethod] = useState<'cash' | 'mpesa' | 'bank' | 'card'>('mpesa');
    const [layawayRefCode, setLayawayRefCode] = useState<string>('');
    const [layawayFrequency, setLayawayFrequency] = useState<'flexible' | 'daily' | 'weekly' | 'monthly'>('weekly');
    const [layawayTargetDate, setLayawayTargetDate] = useState<string>(() => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
    const [layawayNotes, setLayawayNotes] = useState<string>('');

    // Selected item for pricing negotiation
    const [selectedItem, setSelectedItem] = useState<RetailInventoryItem | CafeMenuItem | null>(null);
    const [negotiatedPrice, setNegotiatedPrice] = useState<string>('');
    const [selectedQuantity, setSelectedQuantity] = useState<number>(1);

    // CRM state
    const [allCustomers, setAllCustomers] = useState<RetailCustomer[]>([]);
    const [allStores, setAllStores] = useState<RetailStore[]>([]);
    const [customerSearch, setCustomerSearch] = useState('');
    const [selectedCustomer, setSelectedCustomer] = useState<RetailCustomer | null>(null);
    const [categories, setCategories] = useState<string[]>([]);
    const [categoryFilter, setCategoryFilter] = useState<string>('all');


    // Education mode states
    const [students, setStudents] = useState<User[]>([]);
    const [studentSearchQuery, setStudentSearchQuery] = useState('');
    const [selectedStudent, setSelectedStudent] = useState<User | null>(null);
    const [signatureData, setSignatureData] = useState<string>(''); // Base64 data URL
    const canvasRef = React.useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);

    useEffect(() => {
        if (preSelectedUser) {
            setSelectedStudent(preSelectedUser);
            setCustomerInfo({
                name: preSelectedUser.name,
                phone: preSelectedUser.phoneNumber || '',
                email: preSelectedUser.email || ''
            });
            setIsCheckoutModalOpen(true);
            if (onClearPreSelectedUser) {
                onClearPreSelectedUser();
            }
        }
    }, [preSelectedUser, onClearPreSelectedUser]);

    const fetchStudents = async () => {
        try {
            const data = await apiService.fetchModuleRecords<User>('users', institutionId);
            const eligibleRoles = [
                'student',
                'teacher', 'lecturer', 'hod', 'dos', 'deputy', 'head_teacher',
                'support_staff', 'librarian', 'security', 'info_desk', 'store', 'boarding_master', 'driver', 'transport_assistant', 'attendant', 'worker', 'secretary', 'finance'
            ];
            const filtered = (data || []).filter(u => 
                eligibleRoles.includes(u.role) || 
                (Array.isArray(u.roles) && u.roles.some(r => eligibleRoles.includes(r)))
            );
            setStudents(filtered);
        } catch (err) {
            console.error("Fetch students error:", err);
        }
    };

    const clearSignature = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setSignatureData('');
    };

    const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        
        let clientX = 0;
        let clientY = 0;

        if ('touches' in e) {
            if (e.touches.length === 0) return { x: 0, y: 0 };
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }

        // Scale coordinates to match canvas internal resolution (width/height attributes vs CSS bounding client rect)
        return {
            x: ((clientX - rect.left) / rect.width) * canvas.width,
            y: ((clientY - rect.top) / rect.height) * canvas.height
        };
    };

    const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
        e.preventDefault();
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const coords = getCoordinates(e);
        ctx.beginPath();
        ctx.moveTo(coords.x, coords.y);
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#4f46e5'; // Indigo stroke
        setIsDrawing(true);
    };

    const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
        if (!isDrawing) return;
        e.preventDefault();
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const coords = getCoordinates(e);
        ctx.lineTo(coords.x, coords.y);
        ctx.stroke();
    };

    const stopDrawing = () => {
        if (!isDrawing) return;
        setIsDrawing(false);
        const canvas = canvasRef.current;
        if (canvas) {
            setSignatureData(canvas.toDataURL());
        }
    };

    const [institution, setInstitution] = useState<any>(null);

    useEffect(() => {
        fetchProducts();
        fetchCustomers();
        fetchStores();
        fetchCategories();
        fetchLogistics();
        if (isEducation) {
            fetchStudents();
        }

        if (institutionId) {
            apiService.fetchInstitutions(institutionId).then(data => {
                if (data && data.length > 0) {
                    setInstitution(data[0]);
                }
            }).catch(() => {});
        }

        // Auto-migration for new schema fields in retail_sales & conversion of retail IDs to TEXT (Safe execution)
        const migrations = [
            "ALTER TABLE public.retail_sales ADD COLUMN IF NOT EXISTS signature text;",
            "ALTER TABLE public.retail_sales ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;",
            `DO $$ BEGIN
                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'retail_customers' AND column_name = 'id' AND data_type = 'uuid') THEN
                    ALTER TABLE public.retail_sales DROP CONSTRAINT IF EXISTS retail_sales_customer_id_fkey CASCADE;
                    ALTER TABLE public.retail_customers ALTER COLUMN id TYPE TEXT USING id::text;
                    ALTER TABLE public.retail_customers ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;
                    ALTER TABLE public.retail_sales ALTER COLUMN customer_id TYPE TEXT USING customer_id::text;
                END IF;
                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'retail_sales' AND column_name = 'customer_id' AND data_type = 'uuid') THEN
                    ALTER TABLE public.retail_sales DROP CONSTRAINT IF EXISTS retail_sales_customer_id_fkey CASCADE;
                    ALTER TABLE public.retail_sales ALTER COLUMN customer_id TYPE TEXT USING customer_id::text;
                END IF;
            END $$;`
        ];
        migrations.forEach(sql => {
            apiService.runMigration(sql).catch(() => {
                // Silently ignore
            });
        });

        return () => {
            stopStkPolling();
        };
    }, [institutionId, isEducation]);

    // Keep STK phone in sync with customer phone
    useEffect(() => {
        if (customerInfo.phone) {
            const rawClean = String(stkPhone || '').replace(/[^\d]/g, '');
            // If stkPhone is empty or clearly incomplete (e.g. "0" or < 9 digits), sync with customerInfo.phone
            if (!rawClean || rawClean.length < 9) {
                setStkPhone(customerInfo.phone);
            }
        }
    }, [customerInfo.phone]);

    const fetchLogistics = async () => {
        try {
            const [cData, rData] = await Promise.all([
                apiService.fetchModuleRecords('retail_couriers', institutionId).catch(() => []),
                apiService.fetchModuleRecords('retail_delivery_rates', institutionId).catch(() => [])
            ]);
            const cleanCouriers = Array.isArray(cData) ? cData : [];
            const cleanRates = Array.isArray(rData) ? rData : [];
            setCouriers(cleanCouriers);
            setDeliveryRates(cleanRates);
            if (cleanRates.length > 0 && !selectedDeliveryRateId) {
                setSelectedDeliveryRateId(cleanRates[0].id);
            }
        } catch (e) {
            console.error("Failed to load logistics for checkout:", e);
        }
    };

    const fetchCategories = async () => {
        try {
            const data = await apiService.fetchModuleRecords('store_categories', institutionId);
            if (data && data.length > 0) {
                const sorted = data.sort((a, b) => a.sortOrder - b.sortOrder);
                setCategories(sorted.map((c: any) => c.name));
            } else {
                setCategories(['Stationery', 'Textbooks', 'Uniforms', 'Sports Equipment', 'Lab Supplies']);
            }
        } catch {
            setCategories(['Stationery', 'Textbooks', 'Uniforms', 'Sports Equipment', 'Lab Supplies']);
        }
    };

    const fetchStores = async () => {
        try {
            const data = await apiService.fetchModuleRecords<RetailStore>('retail_stores', institutionId);
            console.log(`[DualModePOS] Fetched ${data?.length || 0} stores for institution ${institutionId}`);
            const rawStores = data || [];
            const scopedStores = lockedStoreId ? rawStores.filter(s => s.id === lockedStoreId) : rawStores;
            const effectiveList = scopedStores.length > 0 ? scopedStores : rawStores;
            setAllStores(effectiveList);
            if (effectiveList.length > 0) {
                if (lockedStoreId) {
                    const locked = effectiveList.find(s => s.id === lockedStoreId) || effectiveList[0];
                    setActiveStore(locked);
                } else if (!activeStore) {
                    // In Field Ops: prefer a van_stock store for this agent, else pick first store
                    const agentStore = effectiveList.find(s => s.agentId === currentUser.id && s.storeType === 'van_stock');
                    const defaultStore = agentStore || effectiveList[0];
                    setActiveStore(defaultStore);
                    console.log(`[DualModePOS] Auto-selected store: ${defaultStore.name} (${defaultStore.id})`);
                }
            }
        } catch (err) {
            console.error("Fetch stores error:", err);
        }
    };

    const fetchCustomers = async () => {
        try {
            const [retailData, usersData] = await Promise.all([
                apiService.fetchModuleRecords<RetailCustomer>('retail_customers', institutionId),
                apiService.fetchUsers ? apiService.fetchUsers(institutionId) : Promise.resolve([])
            ]);

            const customersFromUsers: RetailCustomer[] = (usersData || [])
                .filter((u: any) => {
                    const r = (u.role || '').toLowerCase();
                    const roles = (Array.isArray(u.roles) ? u.roles : []).map((x: any) => String(x).toLowerCase());
                    return r === 'customer' || r === 'lead' || roles.includes('customer') || roles.includes('lead');
                })
                .map((u: any) => ({
                    id: u.id,
                    institutionId: u.institutionId || institutionId,
                    name: u.name || u.fullName || u.full_name || u.customerName || (u.email ? u.email.split('@')[0] : 'Customer'),
                    phoneNumber: u.phoneNumber || u.phone_number || u.phone || '',
                    email: u.email || '',
                    totalSpent: u.totalSpent || 0,
                    loyaltyPoints: u.loyaltyPoints || 0,
                    storeId: u.departmentId || u.department_id || u.storeId || u.store_id,
                    createdAt: u.createdAt || new Date().toISOString(),
                    updatedAt: u.updatedAt || u.createdAt || new Date().toISOString()
                } as any));

            const combinedMap = new Map<string, RetailCustomer>();
            (retailData || []).forEach(c => {
                if (lockedStoreId) {
                    const cStore = (c as any).storeId || (c as any).store_id || (c as any).departmentId || (c as any).department_id;
                    if (cStore !== lockedStoreId) return;
                }
                const cleanName = c.name || (c as any).fullName || (c as any).full_name || (c as any).customerName || 'Customer';
                const key = c.id || c.phoneNumber || cleanName;
                if (key) combinedMap.set(key, { ...c, name: cleanName });
            });
            customersFromUsers.forEach((c: any) => {
                if (lockedStoreId && c.storeId !== lockedStoreId) return;
                const key = c.id || c.phoneNumber || c.name;
                if (key && !combinedMap.has(key)) combinedMap.set(key, c);
            });

            setAllCustomers(Array.from(combinedMap.values()));
        } catch (err) {
            console.error("Fetch customers error:", err);
        }
    };

    const fetchProducts = async () => {
        setIsLoading(true);
        try {
            const [retailData, cafeData] = await Promise.all([
                apiService.fetchModuleRecords<RetailInventoryItem>('retail_inventory_items', institutionId),
                apiService.fetchModuleRecords<CafeMenuItem>('cafe_menu_items', institutionId)
            ]);

            const combined: (RetailInventoryItem | CafeMenuItem)[] = [
                ...(retailData || []).map(p => ({ ...p, source: 'retail' })),
                ...(cafeData || []).map(p => ({ ...p, source: 'cafe' }))
            ];
            setProducts(combined);
        } catch (err) {
            console.error("Fetch products error:", err);
        } finally {
            setIsLoading(false);
        }
    };

    // Determine available modes based on viewport and user role
    useEffect(() => {
        const width = window.innerWidth;

        // Auto-detect desktop vs mobile/tablet
        if (width >= 1024) {
            setActiveMode('shop'); // Force shop mode on desktop
        } else if (width < 768) {
            setActiveMode('field'); // Default to field mode on mobile
        } else if ((currentUser.role || '').includes('agent') || currentUser.role === 'field_agent') {
            // Specific overrides for tablet if and role is field agent
            setActiveMode('field');
        }
    }, [currentUser, institutionId]);

    const addToCart = () => {
        if (!selectedItem) return;

        const isCafe = (selectedItem as any).source === 'cafe';
        const basePrice = isCafe ? (selectedItem as any).basePrice : ((selectedItem as any).basePrice || (selectedItem as any).costPrice || 0);

        if (isEducation) {
            // For school inventory issuance
            const maxStock = (selectedItem as any).quantity ?? 0;
            if (selectedQuantity > maxStock) {
                alert(`Cannot issue more than available stock (${maxStock} units).`);
                return;
            }
            if (selectedQuantity < 1) {
                alert('Please enter a valid quantity.');
                return;
            }

            setCart([...cart, {
                item: selectedItem,
                quantity: selectedQuantity,
                finalPrice: 0 // Price is 0 for inventory issuance
            }]);
        } else {
            // For commercial sales
            const numPrice = parseFloat(negotiatedPrice);
            if (isNaN(numPrice)) {
                alert('Please enter a valid price.');
                return;
            }

            if (numPrice < basePrice) {
                alert(`Price cannot be below the Base Price of KES ${basePrice}`);
                return;
            }

            setCart([...cart, {
                item: selectedItem,
                quantity: 1,
                finalPrice: numPrice
            }]);
        }

        setSelectedItem(null);
        setNegotiatedPrice('');
        setSelectedQuantity(1);
    };

    const updateCartItemQuantity = (index: number, newQty: number) => {
        if (newQty < 1) return;
        const newCart = [...cart];
        const item = newCart[index].item;
        
        const isCafe = (item as any).source === 'cafe';
        if (!isCafe) {
            const maxStock = (item as any).quantity ?? 999999;
            if (newQty > maxStock) {
                alert(`Only ${maxStock} units of this item are available in stock.`);
                return;
            }
        }
        
        newCart[index].quantity = newQty;
        setCart(newCart);
    };

    const removeFromCart = (index: number) => {
        const newCart = [...cart];
        newCart.splice(index, 1);
        setCart(newCart);
    };

    const totalAmount = cart.reduce((sum, cartItem) => sum + (cartItem.finalPrice * cartItem.quantity), 0);
    const totalCommission = cart.reduce((sum, cartItem) => {
        const isCafe = (cartItem.item as any).source === 'cafe';
        const basePrice = isCafe ? (cartItem.item as any).basePrice : ((cartItem.item as any).basePrice || (cartItem.item as any).costPrice || 0);
        return sum + ((cartItem.finalPrice - basePrice) * cartItem.quantity);
    }, 0);

    // Dynamic carrier charges calculation
    const selectedDeliveryRate = deliveryRates.find(r => r.id === selectedDeliveryRateId);

    const filteredDeliveryRates = useMemo(() => {
        if (!deliverySearchQuery.trim()) return deliveryRates;
        const q = deliverySearchQuery.toLowerCase().trim();
        return deliveryRates.filter(rate => {
            const dest = String(rate.destination || '').toLowerCase();
            const matchedCourier = couriers.find(c => c.id === (rate.courier_id || rate.courierId));
            const courier = String(rate.courier_name || rate.courierName || matchedCourier?.name || '').toLowerCase();
            const price = String(rate.rate || '');
            return dest.includes(q) || courier.includes(q) || price.includes(q);
        });
    }, [deliveryRates, deliverySearchQuery, couriers]);

    const carrierCharge = useMemo(() => {
        if (!includeCarrierCharges) return 0;
        if (selectedDeliveryRateId && selectedDeliveryRateId !== 'custom' && selectedDeliveryRate) {
            return Number(selectedDeliveryRate.rate) || 0;
        }
        if (selectedDeliveryRateId === 'custom' || (!selectedDeliveryRateId && customCarrierFee)) {
            return parseFloat(String(customCarrierFee)) || 0;
        }
        return 0;
    }, [includeCarrierCharges, selectedDeliveryRateId, selectedDeliveryRate, customCarrierFee]);

    const finalPayableAmount = totalAmount + carrierCharge;

    const resolvedCarrierDetails = useMemo(() => {
        if (!includeCarrierCharges) return null;
        if (selectedDeliveryRateId && selectedDeliveryRateId !== 'custom' && selectedDeliveryRate) {
            const matchedCourier = couriers.find(c => c.id === (selectedDeliveryRate.courier_id || selectedDeliveryRate.courierId));
            const courierName = selectedDeliveryRate.courier_name || selectedDeliveryRate.courierName || matchedCourier?.name || 'Courier Partner';
            return {
                carrierName: courierName,
                destination: selectedDeliveryRate.destination || 'Standard Delivery',
                fee: carrierCharge,
                estimatedDays: selectedDeliveryRate.estimated_days || selectedDeliveryRate.estimatedDays || 1,
                rateId: selectedDeliveryRate.id
            };
        }
        return {
            carrierName: customCarrierName.trim() || 'Express Dispatch',
            destination: customDestination.trim() || 'Customer Destination',
            fee: carrierCharge,
            estimatedDays: parseInt(String(customEstimatedDays)) || 1,
            rateId: 'custom'
        };
    }, [includeCarrierCharges, selectedDeliveryRateId, selectedDeliveryRate, couriers, carrierCharge, customCarrierName, customDestination, customEstimatedDays]);

    const normalizeKenyanPhone = (input: string): string => {
        let p = String(input || '').replace(/[^\d]/g, '');
        if (!p || p.length < 3) return '';
        if (p.startsWith('2540') && p.length >= 13) p = '254' + p.substring(4);
        else if (p.startsWith('0') && p.length === 10) p = '254' + p.substring(1);
        else if (p.length === 9 && (p.startsWith('7') || p.startsWith('1'))) p = '254' + p;
        return p;
    };

    const resolveKenyanPhone = (primary?: string, fallback?: string): { cleanPhone: string; rawPhone: string; isValid: boolean } => {
        const cleanPrimary = normalizeKenyanPhone(primary || '');
        if (cleanPrimary.startsWith('254') && cleanPrimary.length === 12) {
            return { cleanPhone: cleanPrimary, rawPhone: primary || '', isValid: true };
        }

        const cleanFallback = normalizeKenyanPhone(fallback || '');
        if (cleanFallback.startsWith('254') && cleanFallback.length === 12) {
            return { cleanPhone: cleanFallback, rawPhone: fallback || '', isValid: true };
        }

        const chosenRaw = (primary && primary.trim().length > 1) ? primary.trim() : (fallback || primary || '');
        return { cleanPhone: normalizeKenyanPhone(chosenRaw), rawPhone: chosenRaw, isValid: false };
    };

    const stopStkPolling = () => {
        if (stkPollingIntervalRef.current) {
            clearInterval(stkPollingIntervalRef.current);
            stkPollingIntervalRef.current = null;
        }
    };

    const checkKcbStatusOnce = async (checkoutRequestId: string): Promise<boolean> => {
        try {
            const targetStoreForPoll = activeMode === 'field'
                ? (allStores.find(s => s.agentId === currentUser.id && s.storeType === 'van_stock') || activeStore || allStores[0])
                : (activeStore || allStores[0]);
            const resolvedKcb = resolveRetailStoreKcbConfig(institution?.kcbConfig, targetStoreForPoll, institutionId);
            const statusRes = await apiService.checkPaymentStatus('kcb', checkoutRequestId, {
                institutionId,
                ...(resolvedKcb.isStoreOverride ? resolvedKcb.effectiveConfig : {}),
            });
            const statusStr = String(statusRes?.status || '').toLowerCase();
            const resCode = String(statusRes?.resultCode || statusRes?.ResultCode || '');

            const isPending = statusStr === 'pending' || statusStr === 'processing' || statusStr === 'in-progress' || statusStr === 'queued' || statusStr === '';
            const isCompleted = !isPending && statusRes?.success && (
                statusStr === 'completed' || statusStr === 'success' ||
                ((resCode === '0' || resCode === '00') && statusStr !== '')
            );

            if (isCompleted) {
                stopStkPolling();
                setStkState('completed');
                setStkStatusMessage("Payment verified successfully via KCB Open Banking!");
                const mpesaRef = statusRes.transactionId || statusRes.mpesaReceiptNumber || checkoutRequestId;
                await completeFinalSale('kcb_stk', mpesaRef);
                return true;
            } else if (statusStr === 'failed' || (!isPending && (resCode === '1032' || resCode === '1031'))) {
                stopStkPolling();
                setStkState('failed');
                setStkErrorMessage(statusRes?.message || statusRes?.resultDesc || "Transaction was cancelled or declined on customer handset.");
                return false;
            }
        } catch (pollErr) {
            console.warn("Polling payment status warning:", pollErr);
        }
        return false;
    };

    const startStkPolling = (checkoutRequestId: string, initialSeconds = 120) => {
        stopStkPolling();
        stkSecondsLeftRef.current = initialSeconds;
        setStkCountdown(initialSeconds);

        const interval = setInterval(async () => {
            stkSecondsLeftRef.current = Math.max(0, stkSecondsLeftRef.current - 3);
            setStkCountdown(stkSecondsLeftRef.current);

            if (stkSecondsLeftRef.current <= 0) {
                stopStkPolling();
                setStkState('failed');
                setStkErrorMessage("STK Push prompt has taken longer than expected. If the customer completed payment on their phone, click 'Check Status Now' or 'Enter M-Pesa Code' below.");
                return;
            }

            await checkKcbStatusOnce(checkoutRequestId);
        }, 3500);

        stkPollingIntervalRef.current = interval;
    };

    const handleExtendStkTime = (additionalSeconds = 60) => {
        stkSecondsLeftRef.current += additionalSeconds;
        setStkCountdown(stkSecondsLeftRef.current);
        if (stkState === 'failed' && stkCheckoutRequestId) {
            setStkState('polling');
            setStkErrorMessage(null);
            setStkStatusMessage("Resuming live open banking verification...");
            startStkPolling(stkCheckoutRequestId, stkSecondsLeftRef.current);
        }
    };

    const handleManualStatusCheck = async () => {
        if (!stkCheckoutRequestId) return;
        setIsCheckingStatusManually(true);
        const done = await checkKcbStatusOnce(stkCheckoutRequestId);
        setIsCheckingStatusManually(false);
        if (!done && stkState === 'failed') {
            setStkStatusMessage("Status is still pending on KCB gateway. Please wait a moment or enter the M-Pesa receipt code manually.");
        }
    };

    const handleInitiateKcbStk = async () => {
        const { cleanPhone, rawPhone, isValid } = resolveKenyanPhone(stkPhone, customerInfo.phone);
        if (!rawPhone || !cleanPhone || !isValid) {
            alert(`Invalid phone number format: "${rawPhone || 'empty'}". Please enter a valid 10-digit number (e.g. 0712345678 or 254712345678).`);
            return;
        }

        if (stkPhone !== cleanPhone) {
            setStkPhone(cleanPhone);
        }

        // Resolve target store
        let targetStore: RetailStore | undefined;
        if (activeMode === 'field') {
            targetStore = allStores.find(s => s.agentId === currentUser.id && s.storeType === 'van_stock')
                || activeStore
                || allStores[0];
        } else {
            targetStore = activeStore || allStores[0];
        }

        const targetStoreId = targetStore?.id;
        if (!targetStoreId) {
            alert("Please create a Store in the 'Stores' tab before checking out.");
            return;
        }

        const resolvedKcb = resolveRetailStoreKcbConfig(institution?.kcbConfig, targetStore, institutionId);

        setStkState('initiating');
        setStkErrorMessage(null);
        setStkStatusMessage(`Connecting to ${resolvedKcb.displayLabel} for ${cleanPhone}...`);
        setStkCountdown(120);

        try {
            const orderRef = resolvedKcb.formatOrderRef(`POS-${Date.now().toString().slice(-6)}`);
            const res = await apiService.post('/api/payments/kcb-stk-push', {
                customerMobileNumber: cleanPhone,
                phoneNumber: cleanPhone,
                transactionAmount: String(finalPayableAmount),
                amount: finalPayableAmount,
                customerReference: orderRef,
                customerName: customerInfo.name || 'Retail Customer',
                narration: `Retail POS Order (${targetStore?.name || 'Store'})`,
                creditAccountIdentifier: resolvedKcb.creditAccountIdentifier || institutionId,
                institutionId: institutionId,
                config: resolvedKcb.isStoreOverride ? resolvedKcb.effectiveConfig : undefined,
                metadata: {
                    type: 'retail_pos_sale',
                    storeId: targetStoreId,
                    storeName: targetStore?.name,
                    kcbMode: resolvedKcb.mode,
                    kcbAccount: resolvedKcb.creditAccountIdentifier,
                    agentId: currentUser?.id,
                    customerId: selectedCustomer?.id,
                    customerName: customerInfo.name || selectedCustomer?.name || 'Retail Customer',
                    customerPhone: cleanPhone,
                    customerEmail: customerInfo.email || selectedCustomer?.email || '',
                    items: cart.map(c => ({
                        itemId: c.item.id,
                        name: (c.item as any).source === 'cafe' ? `${c.item.name} (Cafe)` : c.item.name,
                        quantity: c.quantity,
                        unitPrice: c.finalPrice,
                        basePrice: (c.item as any).basePrice || (c.item as any).costPrice || 0,
                        source: (c.item as any).source
                    })),
                    carrierIncluded: includeCarrierCharges,
                    carrierFee: carrierCharge,
                    carrierName: resolvedCarrierDetails?.carrierName,
                    carrierDestination: resolvedCarrierDetails?.destination,
                    itemsCount: cart.reduce((s, c) => s + c.quantity, 0)
                }
            });

            if (res.success || res.ResponseCode === '0' || res.ResponseCode === '00') {
                const checkoutReqId = res.CheckoutRequestID || res.checkoutRequestId || `KCB_CO_${Date.now()}`;
                setStkCheckoutRequestId(checkoutReqId);
                setStkState('prompt_sent');
                setStkStatusMessage(`STK Push dispatched to ${cleanPhone}. Please enter your M-Pesa PIN on your phone.`);

                startStkPolling(checkoutReqId);
            } else {
                const errorMsg = res.message || res.ResponseDescription || "KCB Gateway rejected the STK Push prompt.";
                const detailsMsg = res.details ? ` (${typeof res.details === 'object' ? JSON.stringify(res.details) : res.details})` : '';
                setStkState('failed');
                setStkErrorMessage(`${errorMsg}${detailsMsg}`);
            }
        } catch (err: any) {
            console.error("KCB STK Push error:", err);
            setStkState('failed');
            setStkErrorMessage(err?.message || "Failed to initiate KCB STK Push prompt. Please verify gateway settings.");
        }
    };

    const completeFinalSale = async (method: string, mpesaRefCode?: string) => {
        setIsProcessing(true);
        try {
            // CRM Logic: Save or Update Customer and Loyalty (bypassed in education mode)
            const cleanPhone = (p?: string) => String(p || '').replace(/[^\d]/g, '');
            const targetPhone = cleanPhone(customerInfo.phone) || cleanPhone(stkPhone);

            const matchedExisting = selectedCustomer || (targetPhone && targetPhone.length >= 7
                ? allCustomers.find(c => cleanPhone(c.phoneNumber) === targetPhone)
                : null);

            let finalCustomerId = matchedExisting?.id;
            const loyaltyPointsEarned = Math.floor(finalPayableAmount / 100);

            if (!isEducation && (customerInfo.name || targetPhone)) {
                try {
                    const newGeneratedUuid = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                        ? crypto.randomUUID()
                        : undefined;

                    const customerData: any = {
                        institutionId,
                        name: customerInfo.name || matchedExisting?.name || 'Walk-in Customer',
                        phoneNumber: customerInfo.phone || stkPhone || matchedExisting?.phoneNumber,
                        email: customerInfo.email || matchedExisting?.email,
                        totalSpent: (matchedExisting?.totalSpent || 0) + finalPayableAmount,
                        loyaltyPoints: (matchedExisting?.loyaltyPoints || 0) + loyaltyPointsEarned,
                        updatedAt: new Date().toISOString()
                    };

                    if (matchedExisting) {
                        customerData.id = matchedExisting.id;
                    } else {
                        if (newGeneratedUuid) customerData.id = newGeneratedUuid;
                        customerData.createdAt = new Date().toISOString();
                    }

                    const savedCustomer: any = await apiService.saveModuleRecord('retail_customers', customerData);
                    if (savedCustomer && savedCustomer.id) {
                        finalCustomerId = savedCustomer.id;
                    } else if (newGeneratedUuid && !finalCustomerId) {
                        finalCustomerId = newGeneratedUuid;
                    }
                } catch (crmErr) {
                    console.error("CRM/Customer save failed, proceeding with sale only:", crmErr);
                }
            }

            // Resolve the best store for this transaction
            let targetStore: RetailStore | undefined;
            if (activeMode === 'field') {
                targetStore = allStores.find(s => s.agentId === currentUser.id && s.storeType === 'van_stock')
                    || activeStore
                    || allStores[0];
            } else {
                targetStore = activeStore || allStores[0];
            }

            const targetStoreId = targetStore?.id;
            if (!targetStoreId) {
                alert("Please create a Store in the 'Stores' tab before checking out.");
                setIsProcessing(false);
                return;
            }

            const isVanSale = activeMode === 'field' && targetStore?.storeType === 'van_stock';

            const saleData = {
                institutionId,
                storeId: targetStoreId,
                agentId: activeCashier.id,
                customerId: finalCustomerId || null,
                totalAmount: finalPayableAmount,
                paymentMethod: isEducation ? 'issuance' : method,
                customerName: isEducation ? (selectedStudent?.name || customerInfo.name) : (customerInfo.name || matchedExisting?.name || 'Retail Customer'),
                customerPhone: isEducation ? (selectedStudent?.phoneNumber || customerInfo.phone) : (customerInfo.phone || stkPhone || matchedExisting?.phoneNumber),
                customerEmail: isEducation ? (selectedStudent?.email || customerInfo.email) : customerInfo.email,
                items: cart.map(c => ({
                    itemId: c.item.id,
                    name: (c.item as any).source === 'cafe' ? `${c.item.name} (Cafe)` : c.item.name,
                    quantity: c.quantity,
                    unitPrice: c.finalPrice,
                    source: (c.item as any).source
                })),
                signature: isEducation ? signatureData : undefined,
                metadata: {
                    ...(isEducation ? {
                        studentId: selectedStudent?.id,
                        admissionNumber: getStudentId(selectedStudent),
                        isEducationIssuance: true
                    } : {}),
                    cashierId: activeCashier.id,
                    cashierName: activeCashier.name,
                    carrier: includeCarrierCharges ? resolvedCarrierDetails : undefined,
                    carrierFee: carrierCharge,
                    carrierName: resolvedCarrierDetails?.carrierName,
                    carrierDestination: resolvedCarrierDetails?.destination,
                    carrierEstimatedDays: resolvedCarrierDetails?.estimatedDays,
                    kcbCheckoutRequestId: stkCheckoutRequestId || undefined,
                    mpesaReceiptNumber: mpesaRefCode || undefined,
                    paymentGateway: method === 'kcb_stk' ? 'kcb_buni_open_banking' : method
                },
                createdAt: new Date().toISOString()
            };

            let savedSale: any = null;
            let alreadyRecordedByBackend = false;
            if (stkCheckoutRequestId || mpesaRefCode) {
                try {
                    const db = apiService.getSupabase();
                    if (db) {
                        let query = db.from('retail_sales').select('*').limit(1);
                        if (stkCheckoutRequestId) {
                            query = query.or(`metadata->>kcbCheckoutRequestId.eq.${stkCheckoutRequestId},metadata->>mpesaReceiptNumber.eq.${mpesaRefCode || stkCheckoutRequestId}`);
                        } else if (mpesaRefCode) {
                            query = query.eq('metadata->>mpesaReceiptNumber', mpesaRefCode);
                        }
                        const { data: existingSales } = await query;
                        if (existingSales && existingSales.length > 0) {
                            savedSale = existingSales[0];
                            alreadyRecordedByBackend = true;
                            console.log('[DualModePOS] Sale already recorded by backend webhook:', savedSale.id);
                        }
                    }
                } catch (checkErr) {
                    console.warn('[DualModePOS] Checking existing sale error:', checkErr);
                }
            }

            if (!savedSale) {
                try {
                    savedSale = await apiService.saveModuleRecord('retail_sales', saleData);
                } catch (saveErr: any) {
                    console.warn("First save attempt failed, trying fallback without signature/metadata fields:", saveErr);
                    const fallbackSaleData = {
                        ...saleData,
                        signature: undefined,
                        metadata: undefined
                    };
                    savedSale = await apiService.saveModuleRecord('retail_sales', fallbackSaleData);
                }
            }

            if (savedSale && (savedSale as any).id) {
                // If carrier was included and marketplace orders table exists, optionally log dispatch order
                if (includeCarrierCharges && carrierCharge > 0) {
                    try {
                        await apiService.saveModuleRecord('retail_marketplace_orders', {
                            id: `dsp_${Date.now()}_${String((savedSale as any).id).slice(0, 8)}`,
                            institution_id: institutionId,
                            customer_name: saleData.customerName,
                            customer_phone: saleData.customerPhone,
                            delivery_address: resolvedCarrierDetails?.destination || 'Customer Address',
                            destination_id: selectedDeliveryRate?.id || undefined,
                            items_json: saleData.items,
                            items_total: totalAmount,
                            delivery_fee: carrierCharge,
                            total_amount: finalPayableAmount,
                            payment_status: 'Paid',
                            order_status: 'Received',
                            payment_ref: mpesaRefCode || (savedSale as any).id,
                            created_at: new Date().toISOString()
                        }).catch(() => {});
                    } catch (_) {}
                }

                const commissionPromises: Promise<any>[] = [];
                const stockUpdatePromises: Promise<any>[] = [];

                // 1. Prepare Commissions (if not already handled by backend)
                if (!alreadyRecordedByBackend) {
                    for (const c of cart) {
                        const isCafe = (c.item as any).source === 'cafe';
                        const basePrice = isCafe ? (c.item as any).basePrice : ((c.item as any).basePrice || (c.item as any).costPrice || 0);
                        if (c.finalPrice > basePrice) {
                            commissionPromises.push(
                                apiService.saveModuleRecord('retail_commissions_ledger', {
                                    institutionId,
                                    agentId: currentUser.id,
                                    saleId: (savedSale as any).id,
                                    itemId: c.item.id,
                                    basePrice,
                                    soldPrice: c.finalPrice,
                                    commissionAmount: (c.finalPrice - basePrice) * c.quantity,
                                    isPaid: false,
                                    createdAt: new Date().toISOString()
                                }).catch((commErr) => {
                                    console.error("Commission save failed:", commErr);
                                })
                            );
                        }
                    }

                    // 2. Prepare Stock Reductions (if not already handled by backend)
                    for (const c of cart) {
                        const isCafe = (c.item as any).source === 'cafe';
                        if (isCafe) continue;

                        const retailItem = c.item as RetailInventoryItem;
                        const newQty = Math.max(0, (retailItem.quantity || 0) - c.quantity);
                        const { source, ...cleanRetailPayload } = retailItem as any;
                        stockUpdatePromises.push(
                            apiService.saveModuleRecord('retail_inventory_items', {
                                ...cleanRetailPayload,
                                quantity: newQty,
                                lastUpdated: new Date().toISOString()
                            }).catch((stockErr) => {
                                console.error(`Stock update failed for item ${retailItem.name}:`, stockErr);
                            })
                        );
                    }

                    await Promise.all([...commissionPromises, ...stockUpdatePromises]);
                }

                // Thermal Receipt Preview
                try {
                    const completeSaleData = {
                        ...saleData,
                        id: (savedSale as any).id || Date.now().toString(),
                        carrierFee: carrierCharge,
                        carrierName: resolvedCarrierDetails?.carrierName,
                        carrierDestination: resolvedCarrierDetails?.destination
                    };
                    const actualInst = institution || { name: 'Retail Agency', phoneNumber: '', email: '' };
                    const pdfUrl = await generateRetailReceiptPdf(
                        completeSaleData,
                        actualInst,
                        {} as any,
                        actualInst.logoUrl || null,
                        false,
                        isEducation
                    );
                    setReceiptPdfUrl(pdfUrl);
                } catch (pdfErr) {
                    console.error("Failed to generate receipt PDF:", pdfErr);
                }

                setCheckoutSuccess(savedSale);
                setCart([]);
                setIncludeCarrierCharges(false);
                setStkState('idle');
                setStkCheckoutRequestId(null);
                fetchCustomers();
                fetchProducts();
            }
        } catch (err: any) {
            console.error("Checkout error:", err);
            const msg = err?.message || "";
            if (msg.includes('42P01')) {
                alert("Checkout error: Database tables missing. Please run migration 083.");
            } else if (msg.includes('uuid')) {
                alert("Checkout error: System ID mismatch. Please ensure a valid store is created.");
            } else {
                alert(`Failed to process checkout: ${msg || 'Unknown Database Error'}`);
            }
        } finally {
            setIsProcessing(false);
        }
    };

    const handleCreateLayawayPlan = async () => {
        const cleanPhone = (p?: string) => String(p || '').replace(/[^\d]/g, '');
        const trimmedName = (customerInfo.name || selectedCustomer?.name || '').trim();
        const trimmedPhone = (customerInfo.phone || selectedCustomer?.phoneNumber || '').trim();
        if (!trimmedName || !trimmedPhone) {
            alert('Customer Name and Phone Number are required for an installment (Lipa Pole Pole) plan.');
            return;
        }

        const depositVal = layawayDeposit.trim() === '' ? 0 : parseLayawayNum(layawayDeposit, 0);
        if (depositVal < 0 || depositVal > finalPayableAmount + 0.01) {
            alert(`Initial deposit must be between KES 0 and KES ${finalPayableAmount.toLocaleString()}.`);
            return;
        }

        let targetStore: RetailStore | undefined;
        if (activeMode === 'field') {
            targetStore = allStores.find(s => s.agentId === currentUser.id && s.storeType === 'van_stock')
                || activeStore
                || allStores[0];
        } else {
            targetStore = activeStore || allStores[0];
        }
        const targetStoreId = targetStore?.id;
        if (!targetStoreId) {
            alert("Please create a Store in the 'Stores' tab before creating an installment plan.");
            return;
        }

        setIsProcessing(true);
        try {
            const targetPhoneDigits = cleanPhone(trimmedPhone);
            const matchedExisting = selectedCustomer || (targetPhoneDigits.length >= 7
                ? allCustomers.find(c => cleanPhone(c.phoneNumber) === targetPhoneDigits)
                : null);

            let finalCustomerId = matchedExisting?.id || null;
            if (trimmedName || targetPhoneDigits) {
                try {
                    const newUuid = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                        ? crypto.randomUUID()
                        : undefined;
                    const customerData: any = {
                        institutionId,
                        name: trimmedName,
                        phoneNumber: trimmedPhone,
                        email: customerInfo.email || matchedExisting?.email,
                        totalSpent: (matchedExisting?.totalSpent || 0) + depositVal,
                        loyaltyPoints: (matchedExisting?.loyaltyPoints || 0) + Math.floor(depositVal / 100),
                        updatedAt: new Date().toISOString()
                    };
                    if (matchedExisting) {
                        customerData.id = matchedExisting.id;
                    } else {
                        if (newUuid) customerData.id = newUuid;
                        customerData.createdAt = new Date().toISOString();
                    }
                    const savedCust: any = await apiService.saveModuleRecord('retail_customers', customerData);
                    if (savedCust?.id) finalCustomerId = savedCust.id;
                    else if (newUuid && !finalCustomerId) finalCustomerId = newUuid;
                } catch (crmErr) {
                    console.warn('Layaway customer CRM upsert note:', crmErr);
                }
            }

            const nowIso = new Date().toISOString();
            const planId = `rlp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
            const planNumber = generateLayawayPlanNumber();
            const balanceRemaining = Math.max(0, Math.round((finalPayableAmount - depositVal) * 100) / 100);
            const initialStatus = balanceRemaining <= 0 ? 'ready_for_pickup' : 'active';
            const minDepPct = finalPayableAmount > 0 ? Math.round((depositVal / finalPayableAmount) * 10000) / 100 : 0;

            const planItems = cart.map(c => ({
                itemId: c.item.id,
                name: (c.item as any).source === 'cafe' ? `${c.item.name} (Cafe)` : c.item.name,
                quantity: c.quantity,
                unitPrice: c.finalPrice,
                basePrice: (c.item as any).basePrice || (c.item as any).costPrice || 0
            }));

            const planPayload = {
                id: planId,
                institutionId,
                storeId: targetStoreId,
                planNumber,
                customerId: finalCustomerId,
                customerName: trimmedName,
                customerPhone: trimmedPhone,
                customerEmail: customerInfo.email || undefined,
                agentId: currentUser.id,
                items: planItems,
                totalAmount: finalPayableAmount,
                depositAmount: depositVal,
                minDepositPercent: minDepPct,
                amountPaid: depositVal,
                balanceRemaining,
                installmentFrequency: layawayFrequency,
                targetCompletionDate: layawayTargetDate || undefined,
                nextDueDate: layawayTargetDate || undefined,
                status: initialStatus,
                stockReserved: true,
                stockRestocked: false,
                notes: layawayNotes.trim() || undefined,
                metadata: {
                    storeName: targetStore?.name,
                    includeCarrierCharges,
                    carrierFee: carrierCharge,
                    depositMethod: layawayDepositMethod,
                    recordedByName: currentUser.name
                },
                createdAt: nowIso,
                updatedAt: nowIso
            };

            await apiService.saveModuleRecord('retail_layaway_plans', planPayload);

            if (depositVal > 0) {
                await apiService.saveModuleRecord('retail_layaway_payments', {
                    id: `rlpay_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                    institutionId,
                    planId,
                    planNumber,
                    amount: depositVal,
                    paymentMethod: layawayDepositMethod,
                    referenceCode: layawayRefCode.trim().toUpperCase() || undefined,
                    balanceAfter: balanceRemaining,
                    recordedBy: currentUser.id,
                    recordedByName: currentUser.name,
                    paidAt: nowIso,
                    notes: 'Initial Layaway Deposit',
                    createdAt: nowIso
                });
            }

            // Immediately reserve stock (commissions are held until full completion & handover)
            const stockPromises: Promise<any>[] = [];
            for (const c of cart) {
                if ((c.item as any).source === 'cafe') continue;
                const retailItem = c.item as RetailInventoryItem;
                const newQty = Math.max(0, (retailItem.quantity || 0) - c.quantity);
                const { source, ...cleanRetailPayload } = retailItem as any;
                stockPromises.push(
                    apiService.saveModuleRecord('retail_inventory_items', {
                        ...cleanRetailPayload,
                        quantity: newQty,
                        lastUpdated: nowIso
                    }).catch(err => console.error(`Layaway stock reserve failed for ${retailItem.name}:`, err))
                );
            }
            await Promise.all(stockPromises);

            // Best-effort SMS confirmation
            const storeLabel = institution?.name || targetStore?.name || 'Retail Store';
            const smsMsg = `${storeLabel}: Installment Plan ${planNumber} opened for KES ${finalPayableAmount.toLocaleString()}. Deposit paid: KES ${depositVal.toLocaleString()}. Balance: KES ${balanceRemaining.toLocaleString()}. Product is reserved and will be issued upon full payment.`;
            apiService.sendSms(trimmedPhone, smsMsg, undefined, 1, institutionId).catch(() => {});

            setCheckoutSuccess({
                id: planId,
                isLayaway: true,
                planNumber,
                depositAmount: depositVal,
                balanceRemaining,
                totalAmount: finalPayableAmount,
                status: initialStatus,
                customerName: trimmedName,
                customerPhone: trimmedPhone
            });
            setCart([]);
            setIncludeCarrierCharges(false);
            setLayawayDeposit('');
            setLayawayRefCode('');
            setLayawayNotes('');
            fetchCustomers();
            fetchProducts();
        } catch (err: any) {
            console.error('Layaway creation error:', err);
            alert(`Failed to create installment plan: ${err?.message || 'Database error'}`);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleCheckout = async () => {
        if (cart.length === 0) return;
        if (isEducation && !selectedStudent) {
            alert("Please search and select a student before processing issuance.");
            return;
        }
        if (isEducation && !signatureData) {
            const proceedWithoutSignature = window.confirm("No recipient signature has been captured. Would you like to proceed with the issuance anyway?");
            if (!proceedWithoutSignature) {
                return;
            }
        }

        if (!isEducation && paymentMethod === 'layaway') {
            await handleCreateLayawayPlan();
            return;
        }

        if (!isEducation && paymentMethod === 'kcb_stk') {
            await handleInitiateKcbStk();
            return;
        }

        await completeFinalSale(paymentMethod);
    };

    const filteredProducts = products.filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (p.sku?.toLowerCase().includes(searchQuery.toLowerCase())) ||
            ((p as any).barcode && (p as any).barcode.toLowerCase().includes(searchQuery.toLowerCase())) ||
            p.category?.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesCategory = categoryFilter === 'all' || p.category === categoryFilter;
        if (lockedStoreId) {
            const pStoreId = (p as any).storeId || (p as any).store_id;
            const lockedName = activeStore?.name?.toLowerCase();
            const matchesLockedStore =
                pStoreId === lockedStoreId ||
                (lockedName && String((p as any).storeName || '').toLowerCase() === lockedName) ||
                (Array.isArray((p as any).storeStocks) && (p as any).storeStocks.some((ss: any) => ss.storeId === lockedStoreId || ss.store_id === lockedStoreId));
            if (!matchesLockedStore) return false;
        }
        return matchesSearch && matchesCategory;
    });

    const lockPosTerminal = React.useCallback((clearActiveCart = true) => {
        if (clearActiveCart) {
            setCart([]);
            setCustomerInfo({ name: '', phone: '', email: '' });
            setIsCheckoutModalOpen(false);
        }
        setSelectedSwitchUser(null);
        setUnlockSecret('');
        setUnlockError('');
        setIsPosLocked(true);
    }, []);

    // ─── Inactivity Auto-Lock Countdown (pauses during live M-Pesa STK Push or checkout processing) ───
    useEffect(() => {
        if (isEducation || idleTimeoutSeconds <= 0 || isPosLocked) return;

        const resetActivity = () => {
            lastActivityRef.current = Date.now();
        };

        const events: Array<keyof WindowEventMap> = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel'];
        events.forEach(ev => window.addEventListener(ev, resetActivity, { passive: true }));

        const timer = window.setInterval(() => {
            // Pause timer while waiting for M-Pesa STK confirmation or active checkout processing
            if (isProcessing || stkState === 'initiating' || stkState === 'prompt_sent' || stkState === 'polling') {
                lastActivityRef.current = Date.now();
                setRemainingIdleSec(idleTimeoutSeconds);
                return;
            }
            const elapsed = Math.floor((Date.now() - lastActivityRef.current) / 1000);
            const left = Math.max(0, idleTimeoutSeconds - elapsed);
            setRemainingIdleSec(left);
            if (left <= 0) {
                lockPosTerminal(true);
            }
        }, 1000);

        return () => {
            events.forEach(ev => window.removeEventListener(ev, resetActivity));
            window.clearInterval(timer);
        };
    }, [isEducation, idleTimeoutSeconds, isPosLocked, isProcessing, stkState, lockPosTerminal]);

    const showIdleWarning = !isEducation && !isPosLocked && idleTimeoutSeconds > 0 && remainingIdleSec > 0 && remainingIdleSec <= 30;
    const formatIdleClock = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center h-64 bg-white rounded-xl border border-slate-200">
                <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="mt-4 text-xs font-black uppercase tracking-widest text-slate-400">Loading Inventory...</p>
            </div>
        );
    }

    const posContent = (
        <div className={
            isKioskMaximized
                ? 'fixed inset-0 z-[9990] w-screen h-screen bg-slate-100 dark:bg-slate-950 p-3 sm:p-5 flex flex-col gap-3 overflow-hidden'
                : 'flex flex-col gap-4 w-full lg:h-[calc(100vh-11rem)] lg:min-h-[600px] xl:min-h-[650px] lg:overflow-hidden animate-in fade-in slide-in-from-bottom-8 duration-700'
        }>

            {/* Shared-Desktop POS Counter Bar: Cashier Badge, Auto-Lock Timer, Quick Switch & Fullscreen Kiosk */}
            {!isEducation && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-900 text-white rounded-2xl shadow-lg shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center font-black text-xs uppercase shrink-0">
                            {(activeCashier?.name || 'C').slice(0, 2)}
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs font-black uppercase tracking-tight truncate">
                                {activeCashier?.name || 'Cashier'}
                                <span className="ml-2 text-[9px] font-bold text-indigo-300 uppercase">
                                    • {activeStore?.name || 'Counter POS'}
                                </span>
                            </p>
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                                Active Sales Agent {isKioskMaximized ? '• Kiosk Maximized' : ''}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {/* Inactivity Timer Control */}
                        <div className="flex items-center gap-1.5 bg-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-700">
                            <span className={`text-[10px] font-mono font-black ${idleTimeoutSeconds > 0 && remainingIdleSec <= 30 ? 'text-amber-400 animate-pulse' : 'text-emerald-400'}`}>
                                {idleTimeoutSeconds > 0 ? `⏱ ${formatIdleClock(remainingIdleSec)}` : '⏱ OFF'}
                            </span>
                            <select
                                value={idleTimeoutSeconds}
                                onChange={(e) => handleChangeIdleTimeout(Number(e.target.value))}
                                title="Inactivity Auto-Lock Timer"
                                className="bg-transparent text-[10px] font-black uppercase text-slate-300 outline-none cursor-pointer"
                            >
                                <option value={60} className="bg-slate-900">1 min</option>
                                <option value={120} className="bg-slate-900">2 min</option>
                                <option value={180} className="bg-slate-900">3 min</option>
                                <option value={300} className="bg-slate-900">5 min</option>
                                <option value={600} className="bg-slate-900">10 min</option>
                                <option value={0} className="bg-slate-900">Off</option>
                            </select>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setNewPosPin(String((activeCashier as any)?.metadata?.posPin || ''));
                                setShowSetPinModal(true);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-black uppercase tracking-wider text-slate-200 transition-all"
                            title="Set your 4-digit quick switch PIN"
                        >
                            🔑 PIN
                        </button>

                        <button
                            type="button"
                            onClick={() => lockPosTerminal(false)}
                            className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow transition-all"
                        >
                            🔒 Switch / Lock
                        </button>

                        <button
                            type="button"
                            onClick={toggleKioskMaximized}
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-wider shadow transition-all"
                        >
                            {isKioskMaximized ? '✕ Exit Fullscreen' : '⛶ Maximize POS'}
                        </button>
                    </div>
                </div>
            )}

            {/* Mobile Tab Switcher (Visible on mobile/tablet, hidden on desktop) */}
            <div className="lg:hidden flex bg-slate-100/80 dark:bg-slate-800/80 backdrop-blur-md p-1.5 rounded-2xl w-full border border-slate-200/50 dark:border-slate-700/50">
                <button
                    onClick={() => setMobileActiveView('products')}
                    className={`flex-1 py-3 text-center rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${
                        mobileActiveView === 'products'
                            ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm font-black scale-[1.02]'
                            : 'text-slate-500 hover:text-indigo-500'
                    }`}
                >
                    <Layers className="w-4 h-4" />
                    Browse Items ({filteredProducts.length})
                </button>
                <button
                    onClick={() => setMobileActiveView('cart')}
                    className={`flex-1 py-3 text-center rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 relative ${
                        mobileActiveView === 'cart'
                            ? 'bg-white dark:bg-slate-700 text-indigo-650 dark:text-indigo-400 shadow-sm font-black scale-[1.02]'
                            : 'text-slate-500 hover:text-indigo-500'
                    }`}
                >
                    <ShoppingCart className="w-4 h-4" />
                    {isEducation ? 'Issuance Cart' : 'Sales Cart'}
                    {cart.length > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 bg-indigo-600 text-white text-[8px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-white dark:border-slate-900 animate-pulse">
                            {cart.reduce((sum, c) => sum + c.quantity, 0)}
                        </span>
                    )}
                </button>
            </div>

            <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 w-full flex-1 min-h-0 lg:overflow-hidden">

                {/* Product Arena - Left Section */}
                <div className={`flex-grow flex flex-col bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[3rem] shadow-sm border border-white dark:border-slate-800 overflow-hidden transition-all ${
                    mobileActiveView === 'products' ? 'flex' : 'hidden lg:flex'
                }`}>

                {/* Cyber-Header & Mode Switcher */}
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
                    <div className="flex flex-col sm:flex-row gap-4 w-full lg:w-auto">
                        {!isEducation && (
                            <div className="flex bg-slate-200/50 dark:bg-slate-800/50 p-1.5 rounded-2xl w-fit backdrop-blur-md">
                                <button
                                    onClick={() => setActiveMode('shop')}
                                    className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${activeMode === 'shop'
                                        ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm scale-105'
                                        : 'text-slate-500 hover:text-indigo-500'}`}
                                >
                                    <Store className="w-4 h-4" />
                                    In Shop
                                </button>
                                <button
                                    onClick={() => setActiveMode('field')}
                                    className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${activeMode === 'field'
                                        ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm scale-105'
                                        : 'text-slate-500 hover:text-indigo-500'}`}
                                >
                                    <MapPin className="w-4 h-4" />
                                    Active Sale
                                </button>
                            </div>
                        )}

                        {/* Store Selection Dropdown */}
                        <div className="relative group">
                            <select
                                value={activeStore?.id || ''}
                                onChange={(e) => {
                                    const store = allStores.find(s => s.id === e.target.value);
                                    if (store) setActiveStore(store);
                                }}
                                className="pl-10 pr-10 py-3 bg-white dark:bg-slate-800 border-none rounded-2xl text-[10px] font-black uppercase tracking-widest text-indigo-600 shadow-sm focus:ring-2 focus:ring-indigo-500 outline-none appearance-none transition-all hover:bg-slate-50 dark:hover:bg-slate-700 min-w-[180px]"
                            >
                                <option value="" disabled>{allStores.length > 0 ? "Switch Point of Sale" : "No Stores Found"}</option>
                                {allStores.map(s => (
                                    <option key={s.id} value={s.id}>
                                        {s.name} ({s.storeType.replace('_', ' ')})
                                    </option>
                                ))}
                            </select>
                            <Store className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-indigo-400 pointer-events-none" />
                            <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                                <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                            </div>
                        </div>
                    </div>

                </div>

                {/* Floating Search Bar & Filters */}
                <div className="p-6 border-b border-slate-50 dark:border-slate-800 flex flex-col sm:flex-row gap-3 items-center">
                    <div className="relative flex-grow w-full">
                        <Search className="w-5 h-5 absolute left-5 top-1/2 transform -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                        <input
                            type="text"
                            placeholder={activeMode === 'shop' ? "Scan barcode or search master catalog..." : "Search your assigned field inventory..."}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-14 pr-6 py-3.5 bg-slate-100/50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none text-sm font-medium transition-all"
                        />
                    </div>

                    <div className="relative w-full sm:w-48 shrink-0">
                        <select
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                            className="w-full px-4 py-3 bg-slate-100/50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700 rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none cursor-pointer h-12"
                        >
                            <option value="all">All Categories</option>
                            {categories.map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                            ))}
                        </select>
                    </div>

                </div>

                {/* Product List View */}
                <div className="flex-1 overflow-y-auto p-6 bg-slate-50/30 dark:bg-slate-900/10 no-scrollbar">
                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] border border-slate-200 dark:border-slate-700 overflow-x-auto shadow-sm">
                        <table className="w-full text-left border-collapse" style={{ minWidth: '600px' }}>
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b-2 border-indigo-100 dark:border-slate-700">
                                    <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-400">Barcode/SKU</th>
                                    <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-400">Item Name</th>
                                    <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-400">Category</th>
                                    {!isEducation && <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-400 text-right">Price (KES)</th>}
                                    <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-400 text-center">Stock</th>
                                    <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-400 text-center w-24">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredProducts.map((product) => {
                                    const isCafe = (product as any).source === 'cafe';
                                    const skuOrBarcode = product.sku || (product as any).barcode || '-';
                                    const price = (isCafe ? (product as any).basePrice : (product as any).srpPrice) || 0;
                                    const stock = isCafe ? 'Hospitality' : `${(product as any).quantity ?? 0} Left`;
                                    const isSelected = selectedItem?.id === product.id;

                                    return (
                                        <tr
                                            key={product.id}
                                            onClick={() => {
                                                setSelectedItem(product);
                                                setNegotiatedPrice(price.toString());
                                                setSelectedQuantity(1);
                                            }}
                                            className={`border-b border-slate-100 dark:border-slate-700/50 cursor-pointer transition-colors ${
                                                isSelected
                                                    ? 'bg-indigo-50/50 dark:bg-indigo-900/20'
                                                    : 'hover:bg-slate-50/70 dark:hover:bg-slate-700/30'
                                            }`}
                                        >
                                            <td className="px-4 py-3 text-xs font-mono text-slate-500 dark:text-slate-400">
                                                {skuOrBarcode}
                                            </td>
                                            <td className="px-4 py-3 text-xs font-bold text-slate-900 dark:text-white">
                                                {product.name}
                                            </td>
                                            <td className="px-4 py-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                                <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg ${isCafe ? 'bg-orange-100 text-orange-600' : 'bg-indigo-50 text-indigo-600'}`}>
                                                    {product.category || (isCafe ? 'Hospitality' : 'Retail')}
                                                </span>
                                            </td>
                                            {!isEducation && (
                                                <td className="px-4 py-3 text-xs font-black text-slate-900 dark:text-white text-right">
                                                    {price?.toLocaleString()}
                                                </td>
                                            )}
                                            <td className="px-4 py-3 text-xs font-bold text-center">
                                                <span className={isCafe || (product as any).quantity > 0 ? 'text-emerald-600' : 'text-rose-600'}>
                                                    {stock}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                                                <button
                                                    onClick={() => {
                                                        setCart([...cart, {
                                                            item: product,
                                                            quantity: 1,
                                                            finalPrice: price
                                                        }]);
                                                    }}
                                                    className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-black uppercase tracking-widest transition-all"
                                                >
                                                    + Add
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}

                                {filteredProducts.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="py-20 text-center">
                                            <div className="flex flex-col items-center justify-center">
                                                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4">
                                                    <Search className="w-8 h-8 text-slate-300" />
                                                </div>
                                                <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tighter">Void Detected</h3>
                                                <p className="text-slate-400 text-[10px] italic mt-1 font-medium">No items match your query in the current matrix.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Floating Proceed Button on Mobile */}
            {mobileActiveView === 'products' && cart.length > 0 && (
                <div className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] w-[90%] max-w-sm animate-in slide-in-from-bottom-8 duration-500">
                    <button
                        onClick={() => setMobileActiveView('cart')}
                        className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.2em] shadow-2xl flex items-center justify-center gap-3 border border-indigo-500/20 active:scale-95 transition-all"
                    >
                        <ShoppingCart className="w-4 h-4" />
                        Proceed to Manifest ({cart.reduce((sum, c) => sum + c.quantity, 0)} items)
                    </button>
                </div>
            )}

            {/* Backdrop for selectedItem drawer on mobile */}
            {selectedItem && (
                <div 
                    onClick={() => setSelectedItem(null)} 
                    className="lg:hidden fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[80] animate-in fade-in duration-300"
                />
            )}

            {/* Cart & Pricing Engine - Right Section */}
            <div className={`w-full lg:w-[340px] xl:w-[400px] 2xl:w-[450px] flex-col gap-6 shrink-0 lg:h-full lg:overflow-hidden ${
                mobileActiveView === 'cart' ? 'flex' : 'hidden lg:flex'
            }`}>

                {/* Negotiation / Item Focus */}
                <div className={`transition-all duration-500 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-[2.5rem] sm:rounded-[3rem] border border-white dark:border-slate-800 shadow-2xl p-6 sm:p-8
                    ${selectedItem ? 'translate-y-0 opacity-100' : 'translate-y-20 opacity-0 pointer-events-none h-0 lg:h-auto overflow-hidden'}
                    fixed inset-x-4 bottom-4 z-[90] lg:relative lg:inset-auto lg:translate-y-0 lg:opacity-100 lg:pointer-events-auto lg:z-0 lg:p-8 lg:rounded-[3rem]
                `}>
                    {selectedItem && (
                        <div className="space-y-8">
                            <div className="flex justify-between items-start">
                                <div className="space-y-1">
                                    <h3 className="font-black text-slate-900 dark:text-white text-xl tracking-tight leading-tight">{selectedItem.name}</h3>
                                    <p className="text-[10px] font-black uppercase tracking-[.3em] text-indigo-600">
                                        {isEducation ? 'Inventory Issuance Control' : 'Dynamic Pricing Active'}
                                    </p>
                                </div>
                                <button onClick={() => setSelectedItem(null)} className="p-3 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-color"><X className="w-5 h-5 text-slate-400" /></button>
                            </div>

                            <div className="space-y-6">
                                {isEducation ? (
                                    <>
                                        {/* School Issuance Quantity Selector */}
                                        <div className="space-y-3">
                                            <label className="text-[9px] font-black uppercase tracking-[.3em] text-slate-400">Quantity to Issue</label>
                                            <div className="relative group flex items-center gap-3">
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max={(selectedItem as any).quantity ?? 0}
                                                    value={selectedQuantity}
                                                    onChange={(e) => {
                                                        const val = parseInt(e.target.value);
                                                        if (!isNaN(val)) setSelectedQuantity(val);
                                                    }}
                                                    className="w-full px-6 py-5 text-3xl font-black bg-slate-50 dark:bg-slate-800 border-none rounded-[1.5rem] focus:ring-4 focus:ring-indigo-500/10 outline-none text-slate-900 dark:text-white transition-all"
                                                />
                                                <span className="text-xs font-bold text-slate-500 shrink-0">
                                                    / {((selectedItem as any).quantity ?? 0).toLocaleString()} {(selectedItem as any).unit || 'units'}
                                                </span>
                                            </div>
                                        </div>

                                        {selectedQuantity > ((selectedItem as any).quantity ?? 0) && (
                                            <div className="flex gap-3 p-5 bg-rose-50 dark:bg-rose-900/20 text-rose-600 rounded-2xl border border-rose-100 dark:border-rose-900/30">
                                                <AlertCircle className="w-5 h-5 flex-shrink-0 animate-bounce" />
                                                <p className="text-xs font-bold leading-relaxed">System blocked: Quantity exceeds available stock of {((selectedItem as any).quantity ?? 0).toLocaleString()} {(selectedItem as any).unit || 'units'}</p>
                                            </div>
                                        )}

                                        <button
                                            onClick={addToCart}
                                            disabled={selectedQuantity < 1 || selectedQuantity > ((selectedItem as any).quantity ?? 0)}
                                            className="w-full py-5 bg-slate-900 dark:bg-indigo-600 text-white rounded-[1.5rem] font-black uppercase text-[10px] tracking-[0.3em] shadow-2xl hover:scale-105 active:scale-95 disabled:opacity-30 disabled:hover:scale-100 transition-all flex items-center justify-center gap-3"
                                        >
                                            <Plus className="w-5 h-5" />
                                            Commit to Issuance Cart
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        {/* Commercial Pricing Selector */}
                                        <div className="space-y-3">
                                            <label className="text-[9px] font-black uppercase tracking-[.3em] text-slate-400">Negotiated Price (KES)</label>
                                            <div className="relative group">
                                                <HandCoins className="w-6 h-6 absolute left-5 top-1/2 transform -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors" />
                                                <input
                                                    type="number"
                                                    value={negotiatedPrice}
                                                    onChange={(e) => setNegotiatedPrice(e.target.value)}
                                                    className="w-full pl-16 pr-6 py-5 text-3xl font-black bg-slate-50 dark:bg-slate-800 border-none rounded-[1.5rem] focus:ring-4 focus:ring-emerald-500/10 outline-none text-slate-900 dark:text-white transition-all"
                                                />
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between p-6 bg-emerald-500/10 rounded-[2rem] border border-emerald-500/20">
                                            <div className="flex flex-col">
                                                <span className="text-[8px] font-black uppercase tracking-widest text-emerald-600 mb-1">Agent Yield</span>
                                                <span className="text-2xl font-black text-emerald-600">
                                                    KES {Math.max(0, parseFloat(negotiatedPrice || '0') - ((selectedItem as any).source === 'cafe' ? (selectedItem as any).basePrice : ((selectedItem as any).basePrice || (selectedItem as any).costPrice || 0)))?.toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="w-12 h-12 bg-emerald-500 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/30">
                                                <HandCoins className="w-6 h-6" />
                                            </div>
                                        </div>

                                        {parseFloat(negotiatedPrice) < ((selectedItem as any).source === 'cafe' ? (selectedItem as any).basePrice : ((selectedItem as any).basePrice || (selectedItem as any).costPrice || 0)) && (
                                            <div className="flex gap-3 p-5 bg-rose-50 dark:bg-rose-900/20 text-rose-600 rounded-2xl border border-rose-100 dark:border-rose-900/30">
                                                <AlertCircle className="w-5 h-5 flex-shrink-0 animate-bounce" />
                                                <p className="text-xs font-bold leading-relaxed">System blocked: Price is below base KES {((selectedItem as any).source === 'cafe' ? (selectedItem as any).basePrice : ((selectedItem as any).basePrice || (selectedItem as any).costPrice || 0))?.toLocaleString()}</p>
                                            </div>
                                        )}

                                        <button
                                            onClick={addToCart}
                                            disabled={parseFloat(negotiatedPrice) < ((selectedItem as any).source === 'cafe' ? (selectedItem as any).basePrice : ((selectedItem as any).basePrice || (selectedItem as any).costPrice || 0))}
                                            className="w-full py-5 bg-slate-900 dark:bg-indigo-600 text-white rounded-[1.5rem] font-black uppercase text-[10px] tracking-[0.3em] shadow-2xl hover:scale-105 active:scale-95 disabled:opacity-30 disabled:hover:scale-100 transition-all flex items-center justify-center gap-3"
                                        >
                                            <Plus className="w-5 h-5" />
                                            Commit to Cart
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Main Cart Workspace */}
                <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-xl overflow-hidden h-[480px] lg:h-auto">
                    <div className="p-4 sm:p-6 lg:p-8 border-b border-slate-50 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-slate-900 dark:bg-indigo-600 text-white rounded-2xl">
                                <ShoppingCart className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="font-black text-slate-900 dark:text-white uppercase text-xs tracking-[0.2em]">{isEducation ? 'Issue Cart' : 'Active Sale'}</h3>
                                <p className="text-[10px] font-bold text-slate-400 mt-0.5">{cart.length} manifest items</p>
                            </div>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-4 no-scrollbar">
                        {cart.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center py-20 opacity-30 grayscale">
                                <ShoppingCart className="w-16 h-16 mb-6 text-slate-300" />
                                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Cart manifestation pending</p>
                            </div>
                        ) : (
                            cart.map((cartItem, idx) => (
                                <div key={idx} className="group flex justify-between items-center p-3.5 sm:p-5 border border-slate-50 dark:border-slate-800 rounded-[2rem] bg-white dark:bg-slate-800 hover:shadow-xl hover:border-indigo-100 dark:hover:border-indigo-900 transition-all duration-300 animate-in slide-in-from-right-4">
                                    <div className="flex-1 space-y-1">
                                        <p className="font-black text-slate-900 dark:text-white text-xs uppercase tracking-tight truncate pr-4">{cartItem.item.name}</p>
                                        {!isEducation && (
                                            <p className="text-[10px] font-bold text-indigo-500 italic">KES {cartItem.finalPrice?.toLocaleString()} {cartItem.quantity > 1 ? `x ${cartItem.quantity}` : ''}</p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-4">
                                        {/* Interactive Quantity Control */}
                                        <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900/50 rounded-xl p-1 border border-slate-100 dark:border-slate-800/40">
                                            <button
                                                type="button"
                                                onClick={() => updateCartItemQuantity(idx, cartItem.quantity - 1)}
                                                disabled={cartItem.quantity <= 1}
                                                className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-30 disabled:hover:text-slate-400 transition-all font-bold text-sm"
                                            >
                                                −
                                            </button>
                                            <input
                                                type="number"
                                                min="1"
                                                max={(cartItem.item as any).quantity ?? 9999}
                                                value={cartItem.quantity}
                                                onChange={(e) => {
                                                    const val = parseInt(e.target.value);
                                                    if (!isNaN(val)) updateCartItemQuantity(idx, val);
                                                }}
                                                className="w-12 text-center bg-transparent border-none outline-none font-black text-xs text-slate-900 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus:ring-0"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => updateCartItemQuantity(idx, cartItem.quantity + 1)}
                                                className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-white dark:hover:bg-slate-800 transition-all font-bold text-sm"
                                            >
                                                +
                                            </button>
                                        </div>

                                        {!isEducation && (
                                            <p className="font-black text-slate-900 dark:text-white text-sm shrink-0 min-w-[70px] text-right">KES {(cartItem.finalPrice * cartItem.quantity)?.toLocaleString()}</p>
                                        )}
                                        <button onClick={() => removeFromCart(idx)} className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-xl transition-all">
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    <div className="p-4 sm:p-6 lg:p-8 bg-slate-50/80 dark:bg-slate-900/60 border-t border-slate-50 dark:border-slate-800 space-y-6">
                        <div className="flex flex-col gap-4">
                            {!isEducation && (
                                <div className="flex justify-between items-center p-4 bg-emerald-500/5 rounded-2xl border border-emerald-500/10">
                                    <div className="flex items-center gap-3">
                                        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                                        <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Unrealized Comms</span>
                                    </div>
                                    <span className="text-sm font-black text-emerald-600">KES {totalCommission?.toLocaleString()}</span>
                                </div>
                            )}

                            {isEducation ? (
                                <div className="flex justify-between items-end px-4">
                                    <span className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">Total Items Count</span>
                                    <div className="flex items-end gap-1">
                                        <span className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter">
                                            {cart.reduce((sum, c) => sum + c.quantity, 0)}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex justify-between items-end px-4">
                                    <span className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">Total Liability</span>
                                    <div className="flex items-end gap-1">
                                        <span className="text-sm font-black text-slate-400 mb-1">KES</span>
                                        <span className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter">{totalAmount?.toLocaleString()}</span>
                                    </div>
                                </div>
                            )}
                        </div>

                        <button
                            onClick={() => setIsCheckoutModalOpen(true)}
                            disabled={cart.length === 0}
                            className="w-full py-6 bg-gradient-to-br from-indigo-600 to-fuchsia-700 text-white rounded-[2rem] font-black uppercase text-[12px] tracking-[0.4em] shadow-[0_15px_40px_-10px_rgba(79,70,229,0.4)] hover:shadow-[0_20px_50px_-10px_rgba(79,70,229,0.5)] hover:-translate-y-1 active:translate-y-0 disabled:opacity-20 disabled:grayscale transition-all flex items-center justify-center gap-4"
                        >
                            <CreditCard className="w-6 h-6" />
                            {isEducation ? "Initialize Issuance" : "Initialize Checkout"}
                        </button>
                    </div>
                </div>
            </div>

            </div>

            {/* Premium Checkout Nexus */}
            {isCheckoutModalOpen && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-[100] flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-300">
                    <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-2xl rounded-[2rem] sm:rounded-[3rem] shadow-2xl w-full max-w-xl overflow-hidden border border-white dark:border-slate-800 animate-in zoom-in-95 duration-500 max-h-[92vh] flex flex-col">
                        {checkoutSuccess ? (
                            <div className="p-6 sm:p-12 text-center space-y-6 sm:space-y-8 overflow-y-auto flex-1 no-scrollbar">
                                <div className="w-24 h-24 bg-emerald-500/10 text-emerald-500 rounded-[2.5rem] flex items-center justify-center mx-auto animate-bounce shadow-inner">
                                    <CheckCircleIcon className="w-12 h-12" />
                                </div>
                                <div className="space-y-2">
                                    <h3 className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter uppercase">
                                        {isEducation
                                            ? "Issuance Confirmed"
                                            : checkoutSuccess?.isLayaway
                                                ? "Installment Plan Active"
                                                : "Transaction Verified"}
                                    </h3>
                                    <p className="text-slate-400 font-medium text-xs uppercase tracking-[0.3em]">
                                        {isEducation
                                            ? "academic allocation complete"
                                            : checkoutSuccess?.isLayaway
                                                ? "stock reserved • release upon completion"
                                                : "Matrix manifestation complete"}
                                    </p>
                                </div>

                                <div className="p-6 bg-slate-50 dark:bg-slate-800/50 rounded-[2rem] border border-slate-100 dark:border-slate-700 space-y-3">
                                    {isEducation ? (
                                        <>
                                            <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-500">
                                                <span>Recipient</span>
                                                <span className="text-slate-900 dark:text-white uppercase">{selectedStudent?.name}</span>
                                            </div>
                                            <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-500">
                                                <span>ADM Number</span>
                                                <span className="text-slate-900 dark:text-white uppercase">{(selectedStudent as any)?.admission_number || selectedStudent?.admissionNumber || 'N/A'}</span>
                                            </div>
                                            {signatureData && (
                                                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                                                    <span className="text-[10px] font-black uppercase text-slate-500 block text-left">Captured Signature:</span>
                                                    <img src={signatureData} className="max-h-16 mx-auto mt-2 border border-dashed rounded-lg p-1 bg-white" alt="Signature" />
                                                </div>
                                            )}
                                        </>
                                    ) : checkoutSuccess?.isLayaway ? (
                                        <>
                                            <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-500">
                                                <span>Plan Number</span>
                                                <span className="text-amber-600 font-mono">{checkoutSuccess.planNumber}</span>
                                            </div>
                                            <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-500">
                                                <span>Total Price</span>
                                                <span className="text-slate-900 dark:text-white">KES {Number(checkoutSuccess.totalAmount || 0).toLocaleString()}</span>
                                            </div>
                                            <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-500">
                                                <span>Deposit Paid</span>
                                                <span className="text-emerald-600">KES {Number(checkoutSuccess.depositAmount || 0).toLocaleString()}</span>
                                            </div>
                                            <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-500 border-t border-slate-200 dark:border-slate-700 pt-2">
                                                <span>Remaining Balance</span>
                                                <span className="text-rose-600 text-xs">KES {Number(checkoutSuccess.balanceRemaining || 0).toLocaleString()}</span>
                                            </div>
                                            <p className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2.5 rounded-xl border border-amber-200 dark:border-amber-800">
                                                Product is reserved in stock and will be handed over under the Installments (Layaway) tab once balance is cleared.
                                            </p>
                                        </>
                                    ) : (
                                        <>
                                            {customerInfo.phone && <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-500"><span>SMS Receipt</span><span className="text-slate-900 dark:text-white">{customerInfo.phone}</span></div>}
                                            {customerInfo.email && <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-500"><span>Matrix Link</span><span className="text-slate-900 dark:text-white">{customerInfo.email}</span></div>}
                                        </>
                                    )}
                                </div>

                                {receiptPdfUrl && printerConfig && (
                                    <div className="space-y-4 mb-4">
                                        <button
                                            type="button"
                                            onClick={handlePrint}
                                            className="w-full py-4 bg-gradient-to-r from-indigo-600 to-fuchsia-600 hover:opacity-90 text-white font-black uppercase text-[12px] tracking-[0.4em] rounded-[1.5rem] transition-all shadow-xl flex items-center justify-center gap-2"
                                        >
                                            <Printer className="w-5 h-5" />
                                            Print Receipt
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setShowPrinterSettings(!showPrinterSettings)}
                                            className="w-full py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-600 dark:text-slate-350 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all flex items-center justify-center gap-1.5"
                                        >
                                            ⚙️ Configure Printer ({printerConfig.type === 'system' ? 'System Print' : printerConfig.type === 'bluetooth' ? 'Bluetooth' : 'Network/IP'})
                                        </button>

                                        {showPrinterSettings && (
                                            <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/50 rounded-2xl space-y-4 text-left animate-in slide-in-from-top-2 duration-300">
                                                <div>
                                                    <label className="block text-[9px] font-black uppercase tracking-wider text-slate-400 mb-2">Printer Interface Type</label>
                                                    <div className="grid grid-cols-3 gap-2">
                                                        {(['system', 'bluetooth', 'network'] as const).map((type) => (
                                                            <button
                                                                key={type}
                                                                type="button"
                                                                onClick={() => {
                                                                    const updated = { ...printerConfig, type };
                                                                    setPrinterConfig(updated);
                                                                    savePrinterConfig(updated);
                                                                    if (type === 'bluetooth' && pairedPrinters.length === 0) {
                                                                        handleLoadBluetoothPrinters();
                                                                    }
                                                                }}
                                                                className={`py-2 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${
                                                                    printerConfig.type === type
                                                                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-md'
                                                                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                                                                }`}
                                                            >
                                                                {type === 'system' ? 'System PDF' : type === 'bluetooth' ? 'Bluetooth' : 'IP / Wi-Fi'}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>

                                                {printerConfig.type === 'bluetooth' && (
                                                    <div className="space-y-3">
                                                        <div className="flex justify-between items-center">
                                                            <label className="block text-[9px] font-black uppercase tracking-wider text-slate-400">Select Bluetooth Device</label>
                                                            <button
                                                                type="button"
                                                                onClick={handleLoadBluetoothPrinters}
                                                                className="text-[9px] font-black text-indigo-600 uppercase tracking-widest hover:underline"
                                                                disabled={isBluetoothLoading}
                                                            >
                                                                {isBluetoothLoading ? 'Searching...' : 'Refresh Devices'}
                                                            </button>
                                                        </div>
                                                        {pairedPrinters.length > 0 ? (
                                                            <select
                                                                value={printerConfig.bluetoothAddress || ''}
                                                                onChange={(e) => {
                                                                    const selected = pairedPrinters.find(p => p.address === e.target.value);
                                                                    const updated = {
                                                                        ...printerConfig,
                                                                        bluetoothAddress: e.target.value,
                                                                        bluetoothName: selected?.name
                                                                    };
                                                                    setPrinterConfig(updated);
                                                                    savePrinterConfig(updated);
                                                                }}
                                                                className="w-full px-3 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-850 dark:text-slate-200 outline-none"
                                                            >
                                                                <option value="">-- Choose a Printer --</option>
                                                                {pairedPrinters.map(p => (
                                                                    <option key={p.address} value={p.address}>
                                                                        {p.name} ({p.address})
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        ) : (
                                                            <p className="text-[10px] text-slate-400 italic">No paired Bluetooth devices loaded. Try refreshing.</p>
                                                        )}
                                                    </div>
                                                )}

                                                {printerConfig.type === 'network' && (
                                                    <div className="grid grid-cols-3 gap-3">
                                                        <div className="col-span-2">
                                                            <label className="block text-[9px] font-black uppercase tracking-wider text-slate-400 mb-1.5">Printer IP Address</label>
                                                            <input
                                                                type="text"
                                                                placeholder="e.g. 192.168.1.100"
                                                                value={printerConfig.ipAddress || ''}
                                                                onChange={(e) => {
                                                                    const updated = { ...printerConfig, ipAddress: e.target.value };
                                                                    setPrinterConfig(updated);
                                                                    savePrinterConfig(updated);
                                                                }}
                                                                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-850 dark:text-slate-200 outline-none"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[9px] font-black uppercase tracking-wider text-slate-400 mb-1.5">Port</label>
                                                            <input
                                                                type="number"
                                                                placeholder="9100"
                                                                value={printerConfig.port || 9100}
                                                                onChange={(e) => {
                                                                    const updated = { ...printerConfig, port: parseInt(e.target.value) || 9100 };
                                                                    setPrinterConfig(updated);
                                                                    savePrinterConfig(updated);
                                                                }}
                                                                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-850 dark:text-slate-200 outline-none"
                                                            />
                                                        </div>
                                                    </div>
                                                )}

                                                {printerConfig.type !== 'system' && (
                                                    <div>
                                                        <label className="block text-[9px] font-black uppercase tracking-wider text-slate-400 mb-2">Paper Roll Size</label>
                                                        <div className="grid grid-cols-2 gap-2">
                                                            {([58, 80] as const).map((size) => (
                                                                <button
                                                                    key={size}
                                                                    type="button"
                                                                    onClick={() => {
                                                                        const updated = { ...printerConfig, paperWidth: size };
                                                                        setPrinterConfig(updated);
                                                                        savePrinterConfig(updated);
                                                                    }}
                                                                    className={`py-2 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${
                                                                        printerConfig.paperWidth === size
                                                                            ? 'bg-indigo-600 border-indigo-600 text-white'
                                                                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                                                                    }`}
                                                                >
                                                                    {size}mm Receipt Roll
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                <button
                                    onClick={() => {
                                        setCheckoutSuccess(null);
                                        setIsCheckoutModalOpen(false);
                                        setCustomerInfo({ name: '', phone: '', email: '' });
                                        setSelectedCustomer(null);
                                        setSelectedStudent(null);
                                        setCustomerSearch('');
                                        setStudentSearchQuery('');
                                        setSignatureData('');
                                        setReceiptPdfUrl(null);
                                    }}
                                    className="w-full py-6 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black uppercase text-[12px] tracking-[0.4em] rounded-[1.5rem] hover:scale-105 transition-all shadow-xl"
                                >
                                    Initiate Next Protocol
                                </button>
                            </div>
                        ) : (
                            <div className="flex flex-col flex-1 overflow-hidden">
                                <div className="px-4 py-3 sm:px-10 sm:py-8 border-b border-slate-50 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 bg-indigo-600 text-white rounded-2xl">
                                            <CreditCard className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h3 className="font-black text-slate-900 dark:text-white uppercase text-xs tracking-[0.2em]">
                                                {isEducation ? "Issuance Portal" : "Settlement Nexus"}
                                            </h3>
                                            <p className="text-[10px] font-bold text-slate-400 mt-0.5">
                                                {isEducation ? "Authorize academic resource handoff" : "Validate customer credentials"}
                                            </p>
                                        </div>
                                    </div>
                                    <button onClick={() => setIsCheckoutModalOpen(false)} className="p-3 bg-white dark:bg-slate-800 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-full transition-all border border-slate-100 dark:border-slate-700 shadow-sm">
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>

                                <div className="p-4 sm:p-10 space-y-6 sm:space-y-8 flex-1 overflow-y-auto no-scrollbar">
                                    {isEducation ? (
                                        // ───────────────────────────────────────────
                                        // EDUCATION MODE: Student Search & Verification
                                        // ───────────────────────────────────────────
                                        <div className="space-y-6">
                                            <div className="space-y-4">
                                                <label className="text-[9px] font-black uppercase tracking-[.3em] text-slate-400 ml-4">
                                                    Search Recipient (ADM, Staff ID, Name, or QR)
                                                </label>
                                                <div className="relative">
                                                    <Search className="w-5 h-5 absolute left-6 top-1/2 transform -translate-y-1/2 text-slate-400" />
                                                    <input
                                                        type="text"
                                                        value={studentSearchQuery}
                                                        onChange={e => setStudentSearchQuery(e.target.value)}
                                                        onKeyDown={e => {
                                                            if (e.key === 'Enter') {
                                                                e.preventDefault();
                                                                const exactMatch = students.find(s => 
                                                                    (s.admissionNumber || (s as any).admission_number || '').toLowerCase() === studentSearchQuery.toLowerCase() ||
                                                                    (s.staffId || (s as any).staff_id || '').toLowerCase() === studentSearchQuery.toLowerCase() ||
                                                                    s.id.toLowerCase() === studentSearchQuery.toLowerCase()
                                                                );
                                                                if (exactMatch) {
                                                                    setSelectedStudent(exactMatch);
                                                                    setCustomerInfo({
                                                                        name: exactMatch.name,
                                                                        phone: exactMatch.phoneNumber || '',
                                                                        email: exactMatch.email || ''
                                                                    });
                                                                    setStudentSearchQuery('');
                                                                }
                                                            }
                                                        }}
                                                        className="w-full pl-16 pr-24 py-5 bg-slate-100/50 dark:bg-slate-800/50 border-none rounded-[1.5rem] focus:ring-4 focus:ring-indigo-500/10 outline-none text-sm font-black text-slate-900 dark:text-white placeholder:text-slate-300 transition-all"
                                                        placeholder="Admission No., Staff ID, or Name..."
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            // Simulation of QR scanner
                                                            if (students.length > 0) {
                                                                const randomStudent = students[Math.floor(Math.random() * students.length)];
                                                                setSelectedStudent(randomStudent);
                                                                setCustomerInfo({
                                                                    name: randomStudent.name,
                                                                    phone: randomStudent.phoneNumber || '',
                                                                    email: randomStudent.email || ''
                                                                });
                                                                const isStudent = randomStudent.role === 'student' || (Array.isArray(randomStudent.roles) && randomStudent.roles.includes('student'));
                                                                const idValue = isStudent 
                                                                    ? ((randomStudent as any).admission_number || randomStudent.admissionNumber || 'N/A')
                                                                    : (randomStudent.staffId || (randomStudent as any).staff_id || 'N/A');
                                                                alert(`[QR Scanner Sim] Scanned QR Code successfully! Selected Recipient: ${randomStudent.name} (${idValue})`);
                                                            } else {
                                                                alert("No eligible recipients registered yet in this school to simulate QR scan.");
                                                            }
                                                        }}
                                                        className="absolute right-3 top-1/2 transform -translate-y-1/2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-[9px] font-black uppercase tracking-wider hover:bg-indigo-500 transition-all"
                                                    >
                                                        Scan QR
                                                    </button>

                                                    {studentSearchQuery && (
                                                        <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-700 max-h-48 overflow-y-auto z-50 p-2 space-y-1">
                                                            {students
                                                                .filter(s =>
                                                                    s.name.toLowerCase().includes(studentSearchQuery.toLowerCase()) ||
                                                                    (s.admissionNumber || (s as any).admission_number || '').toLowerCase().includes(studentSearchQuery.toLowerCase()) ||
                                                                    (s.staffId || (s as any).staff_id || '').toLowerCase().includes(studentSearchQuery.toLowerCase())
                                                                )
                                                                .map(s => {
                                                                    const isStudent = s.role === 'student' || (Array.isArray(s.roles) && s.roles.includes('student'));
                                                                    const idLabel = isStudent ? 'ADM' : 'STAFF ID';
                                                                    const idValue = isStudent 
                                                                        ? ((s as any).admission_number || s.admissionNumber || 'N/A')
                                                                        : (s.staffId || (s as any).staff_id || 'N/A');
                                                                    const roleDisplay = s.role.replace('_', ' ');

                                                                    return (
                                                                        <button
                                                                            key={s.id}
                                                                            onClick={() => {
                                                                                setSelectedStudent(s);
                                                                                setCustomerInfo({
                                                                                    name: s.name,
                                                                                    phone: s.phoneNumber || '',
                                                                                    email: s.email || ''
                                                                                });
                                                                                setStudentSearchQuery('');
                                                                            }}
                                                                            className="w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 rounded-xl transition-colors flex justify-between items-center"
                                                                        >
                                                                            <div>
                                                                                <div className="flex items-center gap-2">
                                                                                    <p className="text-xs font-black uppercase text-slate-900 dark:text-white">{s.name}</p>
                                                                                    <span className="px-1.5 py-0.5 text-[8px] font-bold uppercase rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
                                                                                        {roleDisplay}
                                                                                    </span>
                                                                                </div>
                                                                                <p className="text-[10px] text-slate-400 font-bold">{idLabel}: {idValue}</p>
                                                                            </div>
                                                                            {s.email && (
                                                                                <div className="text-right">
                                                                                    <p className="text-[9px] text-slate-400">{s.email}</p>
                                                                                </div>
                                                                            )}
                                                                        </button>
                                                                    );
                                                                })
                                                            }
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {selectedStudent && (
                                                <div className="p-6 bg-indigo-500/5 dark:bg-indigo-500/10 rounded-[2rem] border border-indigo-500/20 space-y-4 animate-in slide-in-from-top-4">
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-[8px] font-black uppercase tracking-widest text-indigo-600">Selected Recipient</span>
                                                        <button
                                                            onClick={() => {
                                                                setSelectedStudent(null);
                                                                setCustomerInfo({ name: '', phone: '', email: '' });
                                                            }}
                                                            className="text-[8px] font-black uppercase tracking-widest text-rose-500 hover:underline"
                                                        >
                                                            Clear
                                                        </button>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="text-[8px] uppercase tracking-wider text-slate-400 block mb-0.5">Recipient Name</label>
                                                            <p className="text-xs font-black text-slate-950 dark:text-white uppercase">{selectedStudent.name}</p>
                                                        </div>
                                                        <div>
                                                            <label className="text-[8px] uppercase tracking-wider text-slate-400 block mb-0.5">
                                                                {selectedStudent.role === 'student' || (Array.isArray(selectedStudent.roles) && selectedStudent.roles.includes('student')) ? 'Admission Number' : 'Staff ID'}
                                                            </label>
                                                            <p className="text-xs font-black text-indigo-600 uppercase">
                                                                 {selectedStudent.role === 'student' || (Array.isArray(selectedStudent.roles) && selectedStudent.roles.includes('student'))
                                                                    ? (getStudentId(selectedStudent) || 'N/A')
                                                                    : (selectedStudent.staffId || (selectedStudent as any).staff_id || getStudentId(selectedStudent) || 'N/A')}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Digital Signature Canvas */}
                                            <div className="space-y-4">
                                                <div className="flex justify-between items-center px-4">
                                                    <label className="text-[9px] font-black uppercase tracking-[.3em] text-slate-400">Recipient Signature (Draw below)</label>
                                                    {signatureData && (
                                                        <button
                                                            onClick={clearSignature}
                                                            className="text-[8px] font-black uppercase tracking-widest text-rose-500 hover:underline"
                                                        >
                                                            Reset Sign
                                                        </button>
                                                    )}
                                                </div>
                                                <div className="relative border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-3xl bg-slate-50 dark:bg-slate-950 overflow-hidden h-40">
                                                    <canvas
                                                        ref={canvasRef}
                                                        width={500}
                                                        height={160}
                                                        onMouseDown={startDrawing}
                                                        onMouseMove={draw}
                                                        onMouseUp={stopDrawing}
                                                        onMouseLeave={stopDrawing}
                                                        onTouchStart={startDrawing}
                                                        onTouchMove={draw}
                                                        onTouchEnd={stopDrawing}
                                                        className="w-full h-full cursor-crosshair touch-none"
                                                    />
                                                    {!signatureData && (
                                                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-40">
                                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center px-4">Draw or sign here</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        // ───────────────────────────────────────────
                                        // RETAIL MODE: Standard Customer Search & Form
                                        // ───────────────────────────────────────────
                                        <div className="space-y-6">
                                            <div className="space-y-4">
                                                <label className="text-[9px] font-black uppercase tracking-[.3em] text-slate-400 ml-4">Search Existing Customer</label>
                                                <div className="relative">
                                                    <Search className="w-5 h-5 absolute left-6 top-1/2 transform -translate-y-1/2 text-slate-400" />
                                                    <input
                                                        type="text"
                                                        value={customerSearch}
                                                        onChange={e => setCustomerSearch(e.target.value)}
                                                        className="w-full pl-16 pr-8 py-5 bg-slate-100/50 dark:bg-slate-800/50 border-none rounded-[1.5rem] focus:ring-4 focus:ring-indigo-500/10 outline-none text-sm font-black text-slate-900 dark:text-white placeholder:text-slate-300 transition-all"
                                                        placeholder="Phone or Name..."
                                                    />
                                                    {customerSearch && (
                                                        <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-700 max-h-48 overflow-y-auto z-50 p-2 space-y-1">
                                                            {allCustomers
                                                                .filter(c => {
                                                                    const cName = (c.name || (c as any).fullName || (c as any).full_name || (c as any).customerName || '').toLowerCase();
                                                                    const cPhone = (c.phoneNumber || (c as any).phone_number || (c as any).phone || '');
                                                                    const q = customerSearch.toLowerCase();
                                                                    return cName.includes(q) || cPhone.includes(q);
                                                                })
                                                                .map(c => {
                                                                    const resolvedName = c.name || (c as any).fullName || (c as any).full_name || (c as any).customerName || 'Customer';
                                                                    const resolvedPhone = c.phoneNumber || (c as any).phone_number || (c as any).phone || '';
                                                                     return (
                                                                         <button
                                                                             key={c.id}
                                                                             onClick={() => {
                                                                                 setSelectedCustomer(c);
                                                                                 setCustomerInfo({ name: resolvedName, phone: resolvedPhone, email: c.email || '' });
                                                                                 setCustomerSearch('');
                                                                             }}
                                                                             className="w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 rounded-xl transition-colors flex justify-between items-center"
                                                                         >
                                                                             <div>
                                                                                 <p className="text-xs font-black uppercase text-slate-900 dark:text-white">{resolvedName}</p>
                                                                                 <p className="text-[10px] text-slate-400 font-bold">{resolvedPhone || 'No Phone'}</p>
                                                                             </div>
                                                                             <div className="text-right">
                                                                                 <p className="text-[10px] font-black text-indigo-600">{c.loyaltyPoints || 0} PTS</p>
                                                                             </div>
                                                                         </button>
                                                                     );
                                                                 })
                                                            }
                                                            <button
                                                                onClick={() => setCustomerSearch('')}
                                                                className="w-full p-2 text-[10px] font-bold text-slate-400 hover:text-indigo-500"
                                                            >
                                                                Clear Search
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="space-y-3">
                                                <div className="flex justify-between items-center px-4">
                                                    <label className="text-[9px] font-black uppercase tracking-[.3em] text-slate-400">Identity Record</label>
                                                    {selectedCustomer && (
                                                        <button
                                                            onClick={() => {
                                                                setSelectedCustomer(null);
                                                                setCustomerInfo({ name: '', phone: '', email: '' });
                                                            }}
                                                            className="text-[8px] font-black uppercase tracking-widest text-rose-500 hover:underline"
                                                        >
                                                            Clear Selection
                                                        </button>
                                                    )}
                                                </div>
                                                <div className="space-y-4">
                                                    <input
                                                        type="text"
                                                        value={customerInfo.name}
                                                        onChange={e => setCustomerInfo({ ...customerInfo, name: e.target.value })}
                                                        className={`w-full px-8 py-5 border-none rounded-[1.5rem] focus:ring-4 outline-none text-sm font-black transition-all ${selectedCustomer ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 ring-2 ring-indigo-500/20' : 'bg-slate-100/50 dark:bg-slate-800/50 text-slate-900 dark:text-white placeholder:text-slate-300 focus:ring-indigo-500/10'}`}
                                                        placeholder="Customer Name"
                                                    />
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <input
                                                            type="tel"
                                                            value={customerInfo.phone}
                                                            onChange={e => setCustomerInfo({ ...customerInfo, phone: e.target.value })}
                                                            className={`w-full px-8 py-5 border-none rounded-[1.5rem] focus:ring-4 outline-none text-sm font-black transition-all ${selectedCustomer ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 ring-2 ring-indigo-500/20' : 'bg-slate-100/50 dark:bg-slate-800/50 text-slate-900 dark:text-white placeholder:text-slate-300 focus:ring-indigo-500/10'}`}
                                                            placeholder="Phone Number"
                                                        />
                                                        <input
                                                            type="email"
                                                            value={customerInfo.email}
                                                            onChange={e => setCustomerInfo({ ...customerInfo, email: e.target.value })}
                                                            className={`w-full px-8 py-5 border-none rounded-[1.5rem] focus:ring-4 outline-none text-sm font-black transition-all ${selectedCustomer ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 ring-2 ring-indigo-500/20' : 'bg-slate-100/50 dark:bg-slate-800/50 text-slate-900 dark:text-white placeholder:text-slate-300 focus:ring-indigo-500/10'}`}
                                                            placeholder="Email Address"
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            {selectedCustomer && (
                                                <div className="p-6 bg-indigo-500/5 dark:bg-indigo-500/10 rounded-[2rem] border border-indigo-500/20 flex justify-between items-center animate-in slide-in-from-top-4">
                                                    <div className="flex flex-col">
                                                        <span className="text-[8px] font-black uppercase tracking-widest text-indigo-600 mb-1">Loyalty Wallet</span>
                                                        <span className="text-xl font-black text-indigo-600">{selectedCustomer.loyaltyPoints} PTS</span>
                                                    </div>
                                                    <div className="text-right flex flex-col items-end">
                                                        <span className="text-[8px] font-black uppercase tracking-widest text-emerald-600 mb-1">Incoming</span>
                                                        <span className="text-xl font-black text-emerald-600">+{Math.floor(totalAmount / 100)} PTS</span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {!isEducation && (
                                        <div className="space-y-4">
                                            {/* Carrier & Delivery Charges Section */}
                                            <div className="p-6 bg-slate-50 dark:bg-slate-800/40 rounded-[2rem] border border-slate-200/80 dark:border-slate-700/60 space-y-4">
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${includeCarrierCharges ? 'bg-amber-500/10 text-amber-600 dark:bg-amber-400/20 dark:text-amber-400' : 'bg-slate-200/50 dark:bg-slate-700/50 text-slate-400'}`}>
                                                            <Truck className="w-5 h-5" />
                                                        </div>
                                                        <div>
                                                            <h5 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white">
                                                                Delivery & Carrier Charges
                                                            </h5>
                                                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                                                Add courier freight or transport fee to checkout
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <label className="relative inline-flex items-center cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={includeCarrierCharges}
                                                            onChange={e => setIncludeCarrierCharges(e.target.checked)}
                                                            className="sr-only peer"
                                                        />
                                                        <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-amber-500"></div>
                                                    </label>
                                                </div>

                                                {includeCarrierCharges && (
                                                    <div className="space-y-4 pt-3 border-t border-slate-200/60 dark:border-slate-700/50 animate-in fade-in slide-in-from-top-2">
                                                        {deliveryRates.length > 0 && (
                                                            <div className="space-y-2.5">
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <span className="text-[9px] font-black uppercase tracking-[.2em] text-slate-400">
                                                                            Preset Delivery Destination Rates
                                                                        </span>
                                                                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                                                            {filteredDeliveryRates.length}{filteredDeliveryRates.length !== deliveryRates.length ? ` / ${deliveryRates.length}` : ''}
                                                                        </span>
                                                                    </div>
                                                                    {deliverySearchQuery && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setDeliverySearchQuery('')}
                                                                            className="text-[10px] text-amber-600 dark:text-amber-400 hover:underline font-bold"
                                                                        >
                                                                            Clear Search
                                                                        </button>
                                                                    )}
                                                                </div>

                                                                {/* Search Bar */}
                                                                <div className="relative">
                                                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                                                                    <input
                                                                        type="text"
                                                                        value={deliverySearchQuery}
                                                                        onChange={e => setDeliverySearchQuery(e.target.value)}
                                                                        placeholder="Search route, town, CBD, or courier (e.g. Meru, Athi River, Fargo)..."
                                                                        className="w-full pl-8 pr-8 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
                                                                    />
                                                                    {deliverySearchQuery && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setDeliverySearchQuery('')}
                                                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                                                            title="Clear search"
                                                                        >
                                                                            <X className="w-3.5 h-3.5" />
                                                                        </button>
                                                                    )}
                                                                </div>

                                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                                                                    {filteredDeliveryRates.map(rate => {
                                                                        const isSelected = selectedDeliveryRateId === rate.id;
                                                                        const courierName = rate.courier_name || rate.courierName || couriers.find(c => c.id === (rate.courier_id || rate.courierId))?.name || 'Courier';
                                                                        return (
                                                                            <button
                                                                                key={rate.id}
                                                                                type="button"
                                                                                onClick={() => setSelectedDeliveryRateId(rate.id)}
                                                                                className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${isSelected
                                                                                    ? 'border-amber-500 bg-amber-500/10 text-amber-900 dark:text-amber-200 shadow-sm'
                                                                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600'}`}
                                                                            >
                                                                                <div className="flex justify-between items-start gap-1">
                                                                                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                                                                                        {rate.destination}
                                                                                    </span>
                                                                                    <span className="text-xs font-black text-amber-600 dark:text-amber-400 whitespace-nowrap">
                                                                                        KES {Number(rate.rate).toLocaleString()}
                                                                                    </span>
                                                                                </div>
                                                                                <div className="flex items-center justify-between text-[9px] text-slate-400 mt-1">
                                                                                    <span>{courierName}</span>
                                                                                    <span>{rate.estimated_days || 1}d turnaround</span>
                                                                                </div>
                                                                            </button>
                                                                        );
                                                                    })}
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setSelectedDeliveryRateId('custom')}
                                                                        className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between ${selectedDeliveryRateId === 'custom'
                                                                            ? 'border-amber-500 bg-amber-500/10 text-amber-900 dark:text-amber-200 shadow-sm'
                                                                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'}`}
                                                                    >
                                                                        <div className="flex flex-col">
                                                                            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                                                                                Custom Carrier / Manual Rate
                                                                            </span>
                                                                            <span className="text-[9px] text-slate-400">Specify courier & amount</span>
                                                                        </div>
                                                                        <Tag className="w-4 h-4 text-amber-600" />
                                                                    </button>
                                                                </div>

                                                                {filteredDeliveryRates.length === 0 && (
                                                                    <div className="p-3.5 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50/50 dark:bg-slate-800/50">
                                                                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                                                            No preset rates match "<span className="font-bold text-slate-700 dark:text-slate-200">{deliverySearchQuery}</span>".
                                                                        </p>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setSelectedDeliveryRateId('custom');
                                                                                setCustomDestination(deliverySearchQuery);
                                                                            }}
                                                                            className="mt-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
                                                                        >
                                                                            Use "{deliverySearchQuery}" as custom destination &rarr;
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}

                                                        {(selectedDeliveryRateId === 'custom' || deliveryRates.length === 0) && (
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700">
                                                                <div>
                                                                    <label className="text-[8px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                                                        Transporter / Carrier Name
                                                                    </label>
                                                                    <input
                                                                        type="text"
                                                                        value={customCarrierName}
                                                                        onChange={e => setCustomCarrierName(e.target.value)}
                                                                        placeholder="e.g. Fargo, Modern Coast, Rider"
                                                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500"
                                                                    />
                                                                </div>
                                                                <div>
                                                                    <label className="text-[8px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                                                        Destination / Area Drop
                                                                    </label>
                                                                    <input
                                                                        type="text"
                                                                        value={customDestination}
                                                                        onChange={e => setCustomDestination(e.target.value)}
                                                                        placeholder="e.g. Mombasa Town, Busia Stage"
                                                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500"
                                                                    />
                                                                </div>
                                                                <div>
                                                                    <label className="text-[8px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                                                        Carrier Fee (KES)
                                                                    </label>
                                                                    <input
                                                                        type="number"
                                                                        min="0"
                                                                        step="10"
                                                                        value={customCarrierFee}
                                                                        onChange={e => setCustomCarrierFee(e.target.value)}
                                                                        placeholder="250"
                                                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500"
                                                                    />
                                                                </div>
                                                                <div>
                                                                    <label className="text-[8px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                                                        Est. Delivery (Days)
                                                                    </label>
                                                                    <input
                                                                        type="number"
                                                                        min="1"
                                                                        value={customEstimatedDays}
                                                                        onChange={e => setCustomEstimatedDays(e.target.value)}
                                                                        placeholder="1"
                                                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500"
                                                                    />
                                                                </div>
                                                            </div>
                                                        )}

                                                        <div className="flex items-center justify-between px-3 py-2 bg-amber-50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 rounded-xl text-xs font-bold text-amber-800 dark:text-amber-300">
                                                            <span className="flex items-center gap-1.5">
                                                                <Truck className="w-3.5 h-3.5 text-amber-600" />
                                                                Carrier Charge Added
                                                            </span>
                                                            <span className="font-black text-amber-700 dark:text-amber-300">
                                                                + KES {carrierCharge.toLocaleString()}
                                                            </span>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Transfer Protocol Section */}
                                            <div className="space-y-4">
                                                <div className="flex justify-between items-center ml-2">
                                                    <label className="text-[9px] font-black uppercase tracking-[.3em] text-slate-400">
                                                        Settlement / Transfer Protocol
                                                    </label>
                                                    {paymentMethod === 'kcb_stk' && (
                                                        <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 flex items-center gap-1">
                                                            <Zap className="w-2.5 h-2.5" /> Instant STK Push
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                                                    {[
                                                        { id: 'kcb_stk', label: 'KCB STK Push', sub: 'Instant Mobile Prompt', icon: KcbIcon },
                                                        { id: 'mpesa', label: 'M-Pesa Manual', sub: 'Till / Paybill Code', icon: MpesaIcon },
                                                        { id: 'card', label: 'Card Payment', sub: 'POS Terminal / Debit', icon: CreditCard },
                                                        { id: 'cash', label: 'Cash Tender', sub: 'Direct Physical Note', icon: HandCoins },
                                                        { id: 'layaway', label: 'Lipa Pole Pole', sub: 'Pay in Installments', icon: Tag }
                                                    ].map(item => {
                                                        const isSelected = paymentMethod === item.id;
                                                        const IconComp = item.icon;
                                                        return (
                                                            <button
                                                                key={item.id}
                                                                type="button"
                                                                onClick={() => {
                                                                    setPaymentMethod(item.id);
                                                                    if (item.id === 'layaway' && layawayDeposit === '') {
                                                                        setLayawayDeposit(String(Math.round(finalPayableAmount * 0.2)));
                                                                    }
                                                                }}
                                                                className={`group relative p-3 rounded-2xl border-2 transition-all duration-300 flex flex-col items-center gap-2 text-center ${isSelected
                                                                    ? item.id === 'kcb_stk'
                                                                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-xl shadow-emerald-600/20'
                                                                        : item.id === 'layaway'
                                                                            ? 'bg-amber-600 border-amber-600 text-white shadow-xl shadow-amber-600/20'
                                                                            : 'bg-indigo-600 border-indigo-600 text-white shadow-xl shadow-indigo-500/20'
                                                                    : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300'}`}
                                                            >
                                                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300'}`}>
                                                                    <IconComp className="w-5 h-5" />
                                                                </div>
                                                                <div>
                                                                    <div className={`text-[10px] font-black uppercase tracking-wider ${isSelected ? 'text-white' : 'text-slate-700 dark:text-slate-200'}`}>
                                                                        {item.label}
                                                                    </div>
                                                                    <div className={`text-[8px] tracking-tight ${isSelected ? 'text-white/80' : 'text-slate-400'}`}>
                                                                        {item.sub}
                                                                    </div>
                                                                </div>
                                                                {isSelected && (
                                                                    <div className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-white dark:bg-slate-900 rounded-full flex items-center justify-center border-2 border-emerald-600 text-emerald-600 shadow">
                                                                        <CheckCircleIcon className="w-3 h-3" />
                                                                    </div>
                                                                )}
                                                            </button>
                                                        );
                                                    })}
                                                </div>

                                                {/* Lipa Pole Pole / Installment Plan Setup Panel */}
                                                {paymentMethod === 'layaway' && (
                                                    <div className="p-4 bg-gradient-to-r from-amber-500/5 via-orange-500/5 to-amber-500/10 dark:from-amber-950/30 dark:to-orange-950/20 rounded-2xl border border-amber-500/25 space-y-3 animate-in fade-in slide-in-from-top-2">
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-xs font-black text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                                                                Lipa Pole Pole / Installment Setup
                                                            </span>
                                                            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400">
                                                                Stock Reserved Immediately
                                                            </span>
                                                        </div>

                                                        <div className="flex flex-wrap gap-2">
                                                            {[10, 20, 30, 50].map(pct => (
                                                                <button
                                                                    key={pct}
                                                                    type="button"
                                                                    onClick={() => setLayawayDeposit(String(Math.round((finalPayableAmount * pct) / 100)))}
                                                                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-[10px] font-black text-amber-800 dark:text-amber-200 hover:bg-amber-50"
                                                                >
                                                                    {pct}% (KES {Math.round((finalPayableAmount * pct) / 100).toLocaleString()})
                                                                </button>
                                                            ))}
                                                        </div>

                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                            <div>
                                                                <label className="text-[9px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                                                                    Initial Deposit Today (KES)
                                                                </label>
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    max={finalPayableAmount}
                                                                    value={layawayDeposit}
                                                                    onChange={e => setLayawayDeposit(e.target.value)}
                                                                    placeholder="0"
                                                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-amber-500/30 rounded-xl text-sm font-black text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="text-[9px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                                                                    Deposit Payment Method
                                                                </label>
                                                                <select
                                                                    value={layawayDepositMethod}
                                                                    onChange={e => setLayawayDepositMethod(e.target.value as any)}
                                                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-amber-500/30 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                                                                >
                                                                    <option value="mpesa">M-Pesa</option>
                                                                    <option value="cash">Cash</option>
                                                                    <option value="bank">Bank Transfer</option>
                                                                    <option value="card">Card</option>
                                                                </select>
                                                            </div>
                                                            <div>
                                                                <label className="text-[9px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                                                                    Reference / M-Pesa Code (Optional)
                                                                </label>
                                                                <input
                                                                    type="text"
                                                                    value={layawayRefCode}
                                                                    onChange={e => setLayawayRefCode(e.target.value.toUpperCase())}
                                                                    placeholder="e.g. TKA4928JDL"
                                                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="text-[9px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                                                                    Installment Schedule & Target Date
                                                                </label>
                                                                <div className="grid grid-cols-2 gap-2">
                                                                    <select
                                                                        value={layawayFrequency}
                                                                        onChange={e => setLayawayFrequency(e.target.value as any)}
                                                                        className="px-2 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-[11px] font-bold text-slate-900 dark:text-white outline-none"
                                                                    >
                                                                        <option value="daily">Daily</option>
                                                                        <option value="weekly">Weekly</option>
                                                                        <option value="monthly">Monthly</option>
                                                                        <option value="flexible">Flexible</option>
                                                                    </select>
                                                                    <input
                                                                        type="date"
                                                                        value={layawayTargetDate}
                                                                        onChange={e => setLayawayTargetDate(e.target.value)}
                                                                        className="px-2 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-[11px] font-bold text-slate-900 dark:text-white outline-none"
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-white/80 dark:bg-slate-900/70 rounded-xl border border-amber-200 dark:border-amber-800/50 text-xs font-bold">
                                                            <span>Total: KES {finalPayableAmount.toLocaleString()}</span>
                                                            <span className="text-emerald-600">Deposit: KES {parseLayawayNum(layawayDeposit, 0).toLocaleString()}</span>
                                                            <span className="text-rose-600">Balance: KES {Math.max(0, finalPayableAmount - parseLayawayNum(layawayDeposit, 0)).toLocaleString()}</span>
                                                        </div>
                                                        <p className="text-[10px] font-semibold text-amber-800 dark:text-amber-300 leading-relaxed">
                                                            Stock is reserved immediately. Product will only be handed over once the full balance is paid.
                                                        </p>
                                                    </div>
                                                )}

                                                {/* KCB STK Phone Input Panel */}
                                                {paymentMethod === 'kcb_stk' && (
                                                    <div className="p-4 bg-gradient-to-r from-emerald-500/5 via-teal-500/5 to-emerald-500/10 dark:from-emerald-950/30 dark:to-teal-950/20 rounded-2xl border border-emerald-500/20 space-y-3 animate-in fade-in slide-in-from-top-2">
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                <KcbIcon className="w-5 h-5 text-emerald-600" />
                                                                <span className="text-xs font-black text-emerald-900 dark:text-emerald-300 uppercase tracking-wider">
                                                                    Target Customer M-Pesa Handset
                                                                </span>
                                                            </div>
                                                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                                                <ShieldCheck className="w-3 h-3" /> KCB Secure Push
                                                            </span>
                                                        </div>

                                                        <div className="relative">
                                                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                                                                <Phone className="w-4 h-4 text-emerald-600" />
                                                            </div>
                                                            <input
                                                                type="tel"
                                                                value={stkPhone || customerInfo.phone || ''}
                                                                onChange={e => {
                                                                    const val = e.target.value;
                                                                    setStkPhone(val);
                                                                    setCustomerInfo(prev => ({ ...prev, phone: val }));
                                                                }}
                                                                placeholder="e.g. 0712 345 678 or 254712345678"
                                                                className="w-full pl-11 pr-4 py-3 bg-white dark:bg-slate-900 border border-emerald-500/30 rounded-xl text-sm font-black text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                                                            />
                                                        </div>
                                                        {customerInfo.phone && (
                                                            <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 px-1">
                                                                <span>Customer Handset:</span>
                                                                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">+{normalizeKenyanPhone(customerInfo.phone)}</span>
                                                            </div>
                                                        )}
                                                        <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                                                            A payment push for <strong className="text-emerald-600 dark:text-emerald-400">KES {finalPayableAmount.toLocaleString()}</strong> will trigger instantly on this customer's screen requiring their M-Pesa PIN.
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                </div>

                                {/* ── STICKY FOOTER: always visible, never scrolls away ── */}
                                <div className="flex-shrink-0 px-4 sm:px-10 py-4 sm:py-6 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-4">
                                    {isEducation ? (
                                        <div className="p-5 bg-slate-900 dark:bg-slate-800 rounded-2xl flex justify-between items-center shadow-xl">
                                            <div className="space-y-0.5">
                                                <span className="text-[10px] font-black uppercase tracking-[.4em] text-slate-400">
                                                    Total Items Count
                                                </span>
                                                <h4 className="text-2xl font-black text-white tracking-tighter">
                                                    {cart.reduce((sum, c) => sum + c.quantity, 0)}
                                                </h4>
                                            </div>
                                            <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center backdrop-blur-md">
                                                <ShoppingCart className="w-6 h-6 text-white/50" />
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="p-5 bg-slate-900 dark:bg-slate-800 rounded-2xl flex justify-between items-center shadow-xl">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[10px] font-black uppercase tracking-[.4em] text-slate-400">
                                                        Net Liability
                                                    </span>
                                                    {includeCarrierCharges && carrierCharge > 0 && (
                                                        <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                                                            Incl. KES {carrierCharge.toLocaleString()} Delivery
                                                        </span>
                                                    )}
                                                </div>
                                                <h4 className="text-2xl font-black text-white tracking-tighter">
                                                    KES {finalPayableAmount?.toLocaleString()}
                                                </h4>
                                                {includeCarrierCharges && carrierCharge > 0 && (
                                                    <p className="text-[10px] text-slate-400">
                                                        Items: KES {totalAmount.toLocaleString()} &bull; Carrier: {resolvedCarrierDetails?.carrierName || 'Courier'}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center backdrop-blur-md">
                                                {paymentMethod === 'kcb_stk' ? (
                                                    <KcbIcon className="w-6 h-6 text-emerald-400" />
                                                ) : (
                                                    <ShoppingCart className="w-6 h-6 text-white/50" />
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    <button
                                        onClick={handleCheckout}
                                        disabled={isProcessing}
                                        className={`w-full py-5 rounded-2xl font-black uppercase text-[12px] tracking-[0.4em] shadow-2xl active:scale-[0.98] transition-all flex items-center justify-center gap-4 disabled:opacity-50 ${
                                            paymentMethod === 'kcb_stk' && !isEducation
                                                ? 'bg-[#008148] hover:bg-[#006e3d] text-white shadow-emerald-600/30'
                                                : paymentMethod === 'layaway' && !isEducation
                                                    ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/30'
                                                    : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30'
                                        }`}
                                    >
                                        {isProcessing ? (
                                            <div className="w-6 h-6 border-4 border-white border-t-transparent rounded-full animate-spin" />
                                        ) : (
                                            <>
                                                {paymentMethod === 'kcb_stk' && !isEducation ? (
                                                    <>
                                                        <KcbIcon className="w-5 h-5 text-white" />
                                                        <span>Dispatch KCB STK Push (KES {finalPayableAmount.toLocaleString()})</span>
                                                    </>
                                                ) : paymentMethod === 'layaway' && !isEducation ? (
                                                    <>
                                                        <Tag className="w-5 h-5 text-white" />
                                                        <span>Create Installment Plan (Deposit KES {parseLayawayNum(layawayDeposit, 0).toLocaleString()})</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Zap className="w-6 h-6" />
                                                        <span>{isEducation ? "Log Issuance" : `Process Settlement (KES ${finalPayableAmount.toLocaleString()})`}</span>
                                                    </>
                                                )}
                                            </>
                                        )}
                                    </button>
                                </div>

                                {/* KCB STK Live Progress & Verification Overlay */}
                                {stkState !== 'idle' && (
                                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-300">
                                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2.5rem] shadow-2xl max-w-md w-full p-8 text-center space-y-6 relative overflow-hidden animate-in zoom-in-95 duration-200">
                                            {/* Glowing header banner */}
                                            <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-emerald-500 via-teal-400 to-[#008148]" />

                                            {/* Status Icon Graphic */}
                                            <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
                                                {stkState === 'completed' ? (
                                                    <div className="w-20 h-20 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center border-2 border-emerald-500 animate-in zoom-in">
                                                        <CheckCircleIcon className="w-12 h-12" />
                                                    </div>
                                                ) : stkState === 'failed' ? (
                                                    <div className="w-20 h-20 rounded-full bg-rose-500/20 text-rose-500 flex items-center justify-center border-2 border-rose-500">
                                                        <AlertCircle className="w-12 h-12" />
                                                    </div>
                                                ) : (
                                                    <>
                                                        <div className="absolute inset-0 rounded-full bg-emerald-500/20 animate-ping" />
                                                        <div className="w-20 h-20 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30 relative">
                                                            <Phone className="w-9 h-9 animate-bounce" />
                                                        </div>
                                                    </>
                                                )}
                                            </div>

                                            {/* Title & Status Message */}
                                            <div className="space-y-2">
                                                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-black uppercase tracking-wider">
                                                    <KcbIcon className="w-4 h-4" /> KCB Open Banking Gateway
                                                </div>
                                                <h3 className="text-xl font-black text-slate-900 dark:text-white">
                                                    {stkState === 'initiating' && "Dispatching STK Prompt..."}
                                                    {(stkState === 'prompt_sent' || stkState === 'polling') && "Awaiting Customer PIN"}
                                                    {stkState === 'completed' && "Payment Verified!"}
                                                    {stkState === 'failed' && "Transaction Incomplete"}
                                                </h3>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
                                                    {stkState === 'initiating' && "Communicating with KCB API to trigger prompt on handset..."}
                                                    {(stkState === 'prompt_sent' || stkState === 'polling') && `An M-Pesa prompt has been sent to +${normalizeKenyanPhone(stkPhone || customerInfo.phone)}. Please ask the customer to enter their PIN.`}
                                                    {stkState === 'completed' && (stkStatusMessage || "M-Pesa transaction confirmed. Finalizing receipt...")}
                                                    {stkState === 'failed' && (stkErrorMessage || "The payment prompt was not completed or was declined.")}
                                                </p>
                                            </div>

                                            {/* Financial details card */}
                                            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 text-left space-y-2">
                                                <div className="flex justify-between items-center text-xs">
                                                    <span className="text-slate-400 font-bold uppercase tracking-wider">Total Payable</span>
                                                    <span className="text-base font-black text-emerald-600 dark:text-emerald-400">
                                                        KES {finalPayableAmount.toLocaleString()}
                                                    </span>
                                                </div>
                                                {includeCarrierCharges && carrierCharge > 0 && (
                                                    <div className="flex justify-between items-center text-[10px] text-slate-500 border-t border-slate-200/60 dark:border-slate-700/50 pt-1">
                                                        <span>Included Carrier Fee:</span>
                                                        <span className="font-bold">KES {carrierCharge.toLocaleString()} ({resolvedCarrierDetails?.carrierName})</span>
                                                    </div>
                                                )}
                                                <div className="flex justify-between items-center text-[10px] text-slate-500 border-t border-slate-200/60 dark:border-slate-700/50 pt-1">
                                                    <span>Recipient Handset:</span>
                                                    <span className="font-mono font-bold text-slate-700 dark:text-slate-300">+{normalizeKenyanPhone(stkPhone || customerInfo.phone)}</span>
                                                </div>
                                                {stkCheckoutRequestId && (
                                                    <div className="flex justify-between items-center text-[9px] text-slate-400 border-t border-slate-200/60 dark:border-slate-700/50 pt-1 truncate">
                                                        <span>Request ID:</span>
                                                        <span className="font-mono truncate max-w-[180px]">{stkCheckoutRequestId}</span>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Countdown timer & Polling spinner */}
                                            {(stkState === 'prompt_sent' || stkState === 'polling') && (
                                                <div className="space-y-2">
                                                    <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                                                        <span className="flex items-center gap-2">
                                                            <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
                                                            Live Open Banking Verification
                                                        </span>
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-mono font-black text-sm">
                                                                {stkCountdown}s
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleExtendStkTime(60)}
                                                                className="px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-wider transition-all shadow-sm"
                                                                title="Add 60 seconds to countdown"
                                                            >
                                                                +60s
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        disabled={isCheckingStatusManually}
                                                        onClick={handleManualStatusCheck}
                                                        className="w-full py-2 px-3 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border border-emerald-500/20"
                                                    >
                                                        <RefreshCw className={`w-3.5 h-3.5 ${isCheckingStatusManually ? 'animate-spin text-emerald-600' : ''}`} />
                                                        {isCheckingStatusManually ? 'Checking Gateway...' : 'Check Status Now'}
                                                    </button>
                                                </div>
                                            )}

                                            {/* Action Buttons */}
                                            <div className="space-y-2">
                                                {stkState === 'failed' && stkCheckoutRequestId && (
                                                    <button
                                                        type="button"
                                                        disabled={isCheckingStatusManually}
                                                        onClick={handleManualStatusCheck}
                                                        className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20"
                                                    >
                                                        <RefreshCw className={`w-4 h-4 ${isCheckingStatusManually ? 'animate-spin' : ''}`} />
                                                        {isCheckingStatusManually ? 'Checking Gateway...' : 'Check Status Now (Customer Paid)'}
                                                    </button>
                                                )}

                                                {stkState === 'failed' && stkCheckoutRequestId && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleExtendStkTime(90)}
                                                        className="w-full py-2.5 px-4 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 border border-emerald-500/20"
                                                    >
                                                        Add +90s & Resume Checking
                                                    </button>
                                                )}

                                                {(stkState === 'prompt_sent' || stkState === 'polling' || stkState === 'failed') && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setIsManualMpesaModalOpen(true)}
                                                        className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg"
                                                    >
                                                        <CheckBadgeIcon className="w-4 h-4 text-emerald-400" />
                                                        Enter M-Pesa Code Manually
                                                    </button>
                                                )}

                                                {stkState === 'failed' && (
                                                    <button
                                                        type="button"
                                                        onClick={handleInitiateKcbStk}
                                                        className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2"
                                                    >
                                                        <RefreshCw className="w-3.5 h-3.5" />
                                                        Send New STK Push Prompt
                                                    </button>
                                                )}

                                                {stkState !== 'completed' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            stopStkPolling();
                                                            setStkState('idle');
                                                        }}
                                                        className="w-full py-2.5 text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                                                    >
                                                        Dismiss / Choose Another Payment Method
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Manual M-Pesa Code Verification Sub-Modal */}
                                {isManualMpesaModalOpen && (
                                    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
                                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-sm w-full p-6 text-center space-y-5 animate-in zoom-in-95">
                                            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-500/20">
                                                <MpesaIcon className="w-7 h-7" />
                                            </div>
                                            <div>
                                                <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wider">
                                                    Manual M-Pesa Code
                                                </h4>
                                                <p className="text-xs text-slate-500 mt-1">
                                                    Enter the 10-character confirmation code from the customer's M-Pesa receipt SMS (e.g. SHK9810ABC).
                                                </p>
                                            </div>

                                            <input
                                                type="text"
                                                autoFocus
                                                value={manualMpesaCode}
                                                onChange={e => setManualMpesaCode(e.target.value.toUpperCase())}
                                                placeholder="e.g. TKA4928JDL"
                                                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-center font-mono font-black text-lg tracking-widest uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                            />

                                            <div className="grid grid-cols-2 gap-3 pt-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setIsManualMpesaModalOpen(false)}
                                                    className="py-3 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider transition-all"
                                                >
                                                    Back
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={!manualMpesaCode.trim() || isProcessing}
                                                    onClick={async () => {
                                                        const code = manualMpesaCode.trim().toUpperCase();
                                                        if (!code) return;
                                                        setIsManualMpesaModalOpen(false);
                                                        stopStkPolling();
                                                        setStkState('idle');
                                                        await completeFinalSale('kcb_stk', code);
                                                    }}
                                                    className="py-3 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-lg shadow-emerald-600/30"
                                                >
                                                    Verify & Complete
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ─── 30-Second Inactivity Auto-Lock Warning Modal ─── */}
            {showIdleWarning && (
                <div className="fixed inset-0 z-[550] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-8 text-center shadow-2xl border-2 border-amber-400 space-y-5">
                        <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 mx-auto flex items-center justify-center text-3xl font-black animate-pulse">
                            {remainingIdleSec}s
                        </div>
                        <div>
                            <h3 className="text-xl font-black uppercase tracking-tight text-slate-900 dark:text-white">POS Inactivity Lock</h3>
                            <p className="text-xs font-medium text-slate-500 mt-1">
                                Counter screen will automatically lock in <strong>{remainingIdleSec} seconds</strong> so the next sales agent can sign in cleanly.
                            </p>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    lastActivityRef.current = Date.now();
                                    setRemainingIdleSec(idleTimeoutSeconds);
                                }}
                                className="py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-lg"
                            >
                                Stay Logged In
                            </button>
                            <button
                                type="button"
                                onClick={() => lockPosTerminal(true)}
                                className="py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black uppercase tracking-wider"
                            >
                                Lock Now
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── Set My 4-Digit Quick POS PIN Modal ─── */}
            {showSetPinModal && (
                <div className="fixed inset-0 z-[560] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
                        <h3 className="text-base font-black uppercase tracking-tight text-slate-900 dark:text-white">Set 4-Digit POS Switch PIN</h3>
                        <p className="text-xs text-slate-500">
                            Allows <strong>{activeCashier?.name}</strong> to unlock this shared POS counter in 2 seconds without re-typing email &amp; password.
                        </p>
                        <input
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            value={newPosPin}
                            onChange={(e) => setNewPosPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="••••"
                            className="w-full text-center tracking-[0.8em] text-2xl font-black py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setShowSetPinModal(false)} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black uppercase text-slate-600">Cancel</button>
                            <button type="button" onClick={handleSaveMyPosPin} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase shadow">Save PIN</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── Fullscreen Quick Cashier Switch Lock Screen (Option B) ─── */}
            {isPosLocked && (
                <div className="fixed inset-0 z-[600] bg-slate-950/95 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto">
                    <div className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-[2.5rem] shadow-2xl overflow-hidden">
                        <div className="p-6 sm:p-8 bg-gradient-to-r from-indigo-700 to-violet-700 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-[0.25em] text-indigo-200">
                                    Shared POS Terminal Locked • {activeStore?.name || 'Counter POS'}
                                </p>
                                <h2 className="text-2xl font-black uppercase tracking-tight mt-1">
                                    Select Sales Agent to Continue
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={handleFullPosLogout}
                                className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-rose-600 text-white text-[10px] font-black uppercase tracking-widest border border-white/20 transition-all shrink-0"
                            >
                                ⎋ Full Sign Out
                            </button>
                        </div>

                        <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6">
                            {/* Left: Cashier / Agent Cards */}
                            <div className="md:col-span-7 space-y-3">
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    Tap Your Name ({posStaffList.length || 1})
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                                    {(posStaffList.length > 0 ? posStaffList : [activeCashier]).map((u) => {
                                        const isSelected = selectedSwitchUser?.id === u.id;
                                        const hasPin = Boolean((u as any)?.metadata?.posPin);
                                        return (
                                            <button
                                                key={u.id}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedSwitchUser(u);
                                                    setUnlockSecret('');
                                                    setUnlockError('');
                                                    setUnlockMode(hasPin ? 'pin' : 'password');
                                                }}
                                                className={`p-3.5 rounded-2xl border text-left transition-all flex items-center gap-3 ${
                                                    isSelected
                                                        ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg scale-[1.01]'
                                                        : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:border-indigo-500'
                                                }`}
                                            >
                                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs uppercase shrink-0 ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-700 text-indigo-300'}`}>
                                                    {(u.name || 'U').slice(0, 2)}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-black truncate">{u.name}</p>
                                                    <p className={`text-[9px] font-bold uppercase truncate ${isSelected ? 'text-indigo-200' : 'text-slate-400'}`}>
                                                        {u.role} {hasPin ? '• PIN Ready' : ''}
                                                    </p>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Right: PIN Pad or Password Unlock */}
                            <form onSubmit={handleUnlockCashier} className="md:col-span-5 bg-slate-800/70 rounded-3xl p-5 border border-slate-700 flex flex-col justify-between space-y-4">
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 gap-1.5 bg-slate-900 p-1 rounded-xl">
                                        <button
                                            type="button"
                                            onClick={() => { setUnlockMode('pin'); setUnlockSecret(''); setUnlockError(''); }}
                                            className={`py-2 rounded-lg text-[10px] font-black uppercase ${unlockMode === 'pin' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
                                        >
                                            4-Digit PIN
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => { setUnlockMode('password'); setUnlockSecret(''); setUnlockError(''); }}
                                            className={`py-2 rounded-lg text-[10px] font-black uppercase ${unlockMode === 'password' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
                                        >
                                            Password
                                        </button>
                                    </div>

                                    {selectedSwitchUser ? (
                                        <p className="text-xs font-bold text-slate-300 text-center">
                                            Unlocking as <span className="text-white font-black">{selectedSwitchUser.name}</span>
                                        </p>
                                    ) : (
                                        <p className="text-xs font-bold text-amber-400 text-center">
                                            Select your name on the left
                                        </p>
                                    )}

                                    <input
                                        type="password"
                                        inputMode={unlockMode === 'pin' ? 'numeric' : 'text'}
                                        maxLength={unlockMode === 'pin' ? 4 : 64}
                                        value={unlockSecret}
                                        onChange={(e) => setUnlockSecret(unlockMode === 'pin' ? e.target.value.replace(/\D/g, '').slice(0, 4) : e.target.value)}
                                        placeholder={unlockMode === 'pin' ? '••••' : 'Enter password...'}
                                        className={`w-full px-4 py-3 rounded-2xl bg-slate-900 border border-slate-700 text-white font-black outline-none focus:ring-2 focus:ring-indigo-500 ${unlockMode === 'pin' ? 'text-center tracking-[0.8em] text-2xl' : 'text-sm'}`}
                                    />

                                    {unlockMode === 'pin' && (
                                        <div className="grid grid-cols-3 gap-2">
                                            {['1','2','3','4','5','6','7','8','9','C','0','⌫'].map(key => (
                                                <button
                                                    key={key}
                                                    type="button"
                                                    onClick={() => {
                                                        if (key === 'C') setUnlockSecret('');
                                                        else if (key === '⌫') setUnlockSecret(prev => prev.slice(0, -1));
                                                        else setUnlockSecret(prev => (prev + key).slice(0, 4));
                                                    }}
                                                    className="py-2.5 rounded-xl bg-slate-900 hover:bg-slate-700 text-white font-black text-sm border border-slate-700 active:scale-95 transition-all"
                                                >
                                                    {key}
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {unlockError && (
                                        <p className="text-[11px] font-bold text-rose-400 text-center">{unlockError}</p>
                                    )}
                                </div>

                                <button
                                    type="submit"
                                    disabled={isUnlocking || !selectedSwitchUser}
                                    className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-widest shadow-lg transition-all"
                                >
                                    {isUnlocking ? 'Verifying...' : 'Unlock POS Terminal'}
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );

    return isKioskMaximized && typeof document !== 'undefined'
        ? createPortal(posContent, document.body)
        : posContent;
}

