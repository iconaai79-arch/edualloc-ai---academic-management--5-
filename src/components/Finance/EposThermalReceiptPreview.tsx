import React, { useEffect, useMemo, useState } from 'react';
import type { Institution, Receipt, User } from '../../types';

const qrPreviewCache = new Map<string, string>();

export interface EposReceiptMeta {
    studentClass?: string;
    isReprint?: boolean;
    previousBalance?: number;
    remainingBalance?: number;
    admNo?: string;
    studentAdmNo?: string;
    admissionNumber?: string;
    studentName?: string;
    accountantName?: string;
    servedBy?: string;
    parentPortalUrl?: string;
    portalUrl?: string;
}

export interface EposThermalReceiptPreviewProps {
    receipt: Receipt;
    student?: User | null;
    institution: Institution;
    logoUrl?: string | null;
    extraMeta?: EposReceiptMeta;
    printRef?: React.RefObject<HTMLDivElement | null>;
}

export const printEposThermalReceiptElement = (el: HTMLElement | null, title: string = 'EPOS Thermal Receipt'): boolean => {
    if (!el || typeof document === 'undefined') return false;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
        iframe.remove();
        return false;
    }

    const safeTitle = title.replace(/[<>&"]/g, '');
    doc.open();
    doc.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    @page { size: 80mm auto; margin: 0; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 4mm;
      width: 80mm;
      background: #ffffff;
      color: #000000;
      font-family: 'Courier New', Courier, monospace, sans-serif;
      font-size: 11px;
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .epos-paper { width: 100%; background: #fff; color: #000; }
    .epos-center { text-align: center; }
    .epos-logo { max-width: 18mm; max-height: 18mm; object-fit: contain; display: block; margin: 0 auto 3mm; }
    .epos-inst-name { font-size: 13px; font-weight: 800; text-transform: uppercase; margin: 0 0 2px; }
    .epos-sub { font-size: 10px; margin: 1px 0; color: #222; }
    .epos-divider { border: 0; border-top: 1px dashed #333; margin: 3mm 0; }
    .epos-solid { border: 0; border-top: 1px solid #333; margin: 1.5mm 0; }
    .epos-badge { font-size: 11.5px; font-weight: 800; margin: 1px 0; }
    .epos-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 6px; margin: 2px 0; font-size: 10.5px; }
    .epos-row-bold { font-weight: 800; }
    .epos-row-total { font-size: 11.5px; font-weight: 800; margin: 3px 0; }
    .epos-meta-line { margin: 2px 0; font-size: 10.5px; word-break: break-word; }
    .epos-qr { width: 24mm; height: 24mm; display: block; margin: 2mm auto 1.5mm; }
    .epos-footer-note { font-size: 9.5px; margin: 2px 0; }
    .epos-italic { font-style: italic; }
  </style>
</head>
<body>${el.outerHTML}</body>
</html>`);
    doc.close();

    const cleanup = () => {
        setTimeout(() => {
            try { iframe.remove(); } catch (_) {}
        }, 1500);
    };

    const triggerPrint = () => {
        try {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
        } finally {
            cleanup();
        }
    };

    let printed = false;
    const printOnce = () => {
        if (printed) return;
        printed = true;
        triggerPrint();
    };

    const imgs = Array.from(doc.querySelectorAll('img'));
    const pendingImgs = imgs.filter(img => !img.complete);
    if (pendingImgs.length === 0) {
        setTimeout(printOnce, 50);
    } else {
        let remaining = pendingImgs.length;
        const onDone = () => {
            remaining -= 1;
            if (remaining <= 0) printOnce();
        };
        pendingImgs.forEach(img => {
            img.addEventListener('load', onDone, { once: true });
            img.addEventListener('error', onDone, { once: true });
        });
        // Safety fallback so printing never hangs on a slow/blocked logo
        setTimeout(printOnce, 800);
    }

    return true;
};

export const EposThermalReceiptPreview: React.FC<EposThermalReceiptPreviewProps> = ({
    receipt,
    student,
    institution,
    logoUrl,
    extraMeta,
    printRef
}) => {
    const [logoHidden, setLogoHidden] = useState(false);

    useEffect(() => {
        setLogoHidden(false);
    }, [logoUrl]);

    const details = useMemo(() => {
        const recNo = receipt.receiptNumber || receipt.id || 'REC-000';
        const formattedDate = receipt.paymentDate
            ? new Date(receipt.paymentDate).toLocaleString('en-GB')
            : new Date().toLocaleString('en-GB');

        const payerName = (receipt as any).payerName || (receipt as any).studentName;
        const resolvedStudentName = extraMeta?.studentName || student?.name || (receipt as any).studentName || (receipt as any).student_name || payerName;
        const resolvedAdm =
            extraMeta?.studentAdmNo ||
            extraMeta?.admNo ||
            extraMeta?.admissionNumber ||
            student?.admissionNumber ||
            (student as any)?.admission_number ||
            (student as any)?.admNo ||
            (student as any)?.adm_no ||
            (student as any)?.staffId ||
            (student as any)?.staff_id ||
            (student as any)?.customStudentId ||
            (student as any)?.registrationNumber ||
            (student as any)?.metadata?.admissionNumber ||
            (student as any)?.metadata?.admission_number ||
            (student as any)?.metadata?.admNo ||
            (student as any)?.metadata?.staffId ||
            (receipt as any)?.admissionNumber ||
            (receipt as any)?.admission_number ||
            (receipt as any)?.admNo ||
            (receipt as any)?.studentAdmissionNumber ||
            (receipt as any)?.metadata?.admissionNumber ||
            'N/A';

        const resolvedClass =
            extraMeta?.studentClass ||
            (student ? (student as any).studentClass || (student as any).grade : '') ||
            (receipt as any).studentClass ||
            (receipt as any).grade ||
            '';

        const resolvedAccountant =
            extraMeta?.accountantName ||
            extraMeta?.servedBy ||
            (receipt as any).accountantName ||
            (receipt as any).accountant ||
            (receipt as any).issuedBy ||
            (receipt as any).servedBy ||
            (receipt as any).cashier ||
            (receipt as any).cashierName ||
            (receipt as any).createdByName ||
            (receipt as any).metadata?.issuedBy ||
            (receipt as any).metadata?.accountantName ||
            (receipt as any).metadata?.servedBy ||
            '';

        let rawItems: any = (receipt as any).items || (receipt as any).allocations || (receipt as any).voteheadsBreakdown || (receipt as any).voteHeadBreakdown;
        if (typeof rawItems === 'string') {
            try { rawItems = JSON.parse(rawItems); } catch (_) {}
        }
        const items: Array<{ name?: string; description?: string; amount?: number }> =
            Array.isArray(rawItems) && rawItems.length > 0
                ? rawItems
                : [{ name: receipt.paidFor || 'Academic Tuition & School Fees', amount: receipt.amountPaid }];

        const locStr = institution?.location
            ? (typeof institution.location === 'string' ? institution.location : 'Finance & Accounting Division').substring(0, 38)
            : '';
        const instPhone = institution?.phoneNumber || (institution as any)?.phone || '';

        const portalOrigin =
            typeof window !== 'undefined' &&
            window.location?.origin &&
            !window.location.origin.includes('localhost') &&
            !window.location.origin.includes('127.0.0.1')
                ? window.location.origin
                : ((institution as any)?.portalUrl || (institution as any)?.website || 'https://portal.eduai.co.ke');

        const parentPortalUrl =
            extraMeta?.parentPortalUrl ||
            extraMeta?.portalUrl ||
            `${portalOrigin}/?view=parent-ledger&adm=${encodeURIComponent(resolvedAdm !== 'N/A' ? resolvedAdm : '')}&inst=${encodeURIComponent(institution?.id || '')}`;

        return {
            recNo,
            formattedDate,
            payerName,
            resolvedStudentName,
            resolvedAdm,
            resolvedClass,
            resolvedAccountant,
            items,
            locStr,
            instPhone,
            parentPortalUrl
        };
    }, [receipt, student, institution, extraMeta]);

    const [qrDataUri, setQrDataUri] = useState<string>(() => qrPreviewCache.get(details.parentPortalUrl) || '');

    useEffect(() => {
        const cached = qrPreviewCache.get(details.parentPortalUrl);
        if (cached) {
            setQrDataUri(cached);
            return;
        }
        let cancelled = false;
        const QRCodeLib = typeof window !== 'undefined' ? (window as any).QRCode : null;
        if (!QRCodeLib?.toDataURL) {
            setQrDataUri('');
            return;
        }
        QRCodeLib.toDataURL(
            details.parentPortalUrl,
            { margin: 1, width: 140, errorCorrectionLevel: 'M' },
            (err: any, url: string) => {
                if (cancelled || err || !url) return;
                if (qrPreviewCache.size > 200) qrPreviewCache.clear();
                qrPreviewCache.set(details.parentPortalUrl, url);
                setQrDataUri(url);
            }
        );
        return () => {
            cancelled = true;
        };
    }, [details.parentPortalUrl]);

    const fmtMoney = (val: number | undefined | null) =>
        Number(val || 0).toLocaleString('en-KE', { minimumFractionDigits: 2 });

    const effectiveLogo = (logoUrl || institution?.logoUrl || '').trim();

    return (
        <div
            ref={printRef as any}
            className="epos-paper w-[320px] max-w-full bg-white text-slate-900 rounded-xl shadow-2xl border border-slate-200 px-5 py-6 font-mono text-[11px] leading-snug select-text shrink-0 h-fit"
        >
            {/* 1. Institution Branding & Header */}
            <div className="epos-center text-center">
                {effectiveLogo && !logoHidden && (
                    <img
                        src={effectiveLogo}
                        alt={institution?.name || 'Institution logo'}
                        onError={() => setLogoHidden(true)}
                        className="epos-logo w-16 h-16 object-contain mx-auto mb-2.5"
                    />
                )}
                <h4 className="epos-inst-name text-[13px] font-black uppercase tracking-tight text-slate-950">
                    {institution?.name || 'INSTITUTION RECEIPT'}
                </h4>
                {details.locStr && <p className="epos-sub text-[10px] text-slate-600 mt-0.5">{details.locStr}</p>}
                {details.instPhone && <p className="epos-sub text-[10px] text-slate-600">Tel: {details.instPhone}</p>}
                {institution?.email && <p className="epos-sub text-[10px] text-slate-600 break-all">{institution.email}</p>}
            </div>

            <hr className="epos-divider border-0 border-t border-dashed border-slate-400 my-3" />

            {/* 2. Receipt Badge */}
            <div className="epos-center text-center mb-2.5">
                {extraMeta?.isReprint && (
                    <p className="epos-badge text-[11px] font-black tracking-widest text-slate-900">*** COPY ***</p>
                )}
                <p className="epos-badge text-[11.5px] font-black uppercase tracking-wide text-slate-950">
                    EPOS OFFICIAL FEE RECEIPT
                </p>
            </div>

            {/* 3. Transaction Details */}
            <div className="space-y-0.5 text-[10.5px] text-slate-800">
                <p className="epos-meta-line"><span className="font-bold">Receipt No:</span> {details.recNo}</p>
                <p className="epos-meta-line"><span className="font-bold">Date:</span> {details.formattedDate}</p>

                {student || details.resolvedStudentName ? (
                    <>
                        <p className="epos-meta-line"><span className="font-bold">Student:</span> {details.resolvedStudentName || 'N/A'}</p>
                        <p className="epos-meta-line"><span className="font-bold">Adm No:</span> {details.resolvedAdm}</p>
                        {details.resolvedClass && (
                            <p className="epos-meta-line"><span className="font-bold">Class:</span> {details.resolvedClass}</p>
                        )}
                    </>
                ) : (details.payerName || receipt.paidFor) ? (
                    <p className="epos-meta-line"><span className="font-bold">Payer:</span> {details.payerName || 'Walk-in / Client'}</p>
                ) : null}

                <p className="epos-meta-line"><span className="font-bold">Payment Mode:</span> {receipt.paymentMethod || 'Cash'}</p>
                {receipt.relatedTransactionId && (
                    <p className="epos-meta-line break-all"><span className="font-bold">Ref/Txn ID:</span> {receipt.relatedTransactionId}</p>
                )}
                {details.resolvedAccountant && (
                    <p className="epos-meta-line"><span className="font-bold">Accountant:</span> {details.resolvedAccountant}</p>
                )}
            </div>

            <hr className="epos-divider border-0 border-t border-dashed border-slate-400 my-3" />

            {/* 4. Line Items */}
            <div className="epos-row epos-row-bold flex justify-between items-center font-black text-[10.5px] text-slate-950">
                <span>Description</span>
                <span>Amount (KES)</span>
            </div>
            <hr className="epos-solid border-0 border-t border-slate-700 my-1.5" />
            <div className="space-y-1 text-[10.5px] text-slate-800">
                {details.items.map((item, idx) => (
                    <div key={idx} className="epos-row flex justify-between items-start gap-2">
                        <span className="break-words">{(item.name || item.description || 'Fee Payment').substring(0, 28)}</span>
                        <span className="tabular-nums shrink-0">{fmtMoney(item.amount)}</span>
                    </div>
                ))}
            </div>

            <hr className="epos-divider border-0 border-t border-dashed border-slate-400 my-3" />

            {/* 5. Totals */}
            <div className="space-y-1">
                <div className="epos-row epos-row-total flex justify-between items-center text-[11.5px] font-black text-slate-950">
                    <span>TOTAL AMOUNT PAID:</span>
                    <span className="tabular-nums shrink-0">KES {fmtMoney(receipt.amountPaid)}</span>
                </div>
                {extraMeta?.previousBalance !== undefined && (
                    <div className="epos-row flex justify-between items-center text-[10.5px] text-slate-700">
                        <span>Previous Balance:</span>
                        <span className="tabular-nums shrink-0">KES {fmtMoney(extraMeta.previousBalance)}</span>
                    </div>
                )}
                {extraMeta?.remainingBalance !== undefined && (
                    <div className="epos-row epos-row-bold flex justify-between items-center text-[10.5px] font-black text-slate-950">
                        <span>Outstanding Balance:</span>
                        <span className="tabular-nums shrink-0">KES {fmtMoney(extraMeta.remainingBalance)}</span>
                    </div>
                )}
            </div>

            <hr className="epos-divider border-0 border-t border-dashed border-slate-400 my-3" />

            {/* 6. Footer & Parent Portal QR */}
            <div className="epos-center text-center space-y-1 text-slate-700">
                {details.resolvedAccountant && (
                    <p className="epos-footer-note text-[10px] font-black text-slate-900">
                        Issued by: {details.resolvedAccountant}
                    </p>
                )}

                {qrDataUri && (
                    <div className="pt-1.5">
                        <p className="epos-footer-note text-[10px] font-black uppercase tracking-wide text-slate-900">
                            PARENTS PORTAL ACCESS
                        </p>
                        <p className="epos-footer-note text-[8.5px] text-slate-500">
                            Scan to view fee statements &amp; live balance
                        </p>
                        <img
                            src={qrDataUri}
                            alt="Parents Portal QR Code"
                            className="epos-qr w-24 h-24 mx-auto my-1.5"
                        />
                    </div>
                )}

                <p className="epos-footer-note epos-italic text-[10px] italic text-slate-700 pt-1">
                    Thank you for your payment!
                </p>
                <p className="epos-footer-note text-[10px] text-slate-600">
                    Valid EPOS Electronic Receipt
                </p>
                <p className="epos-footer-note text-[10px] font-bold tracking-wider text-slate-900">
                    *{details.recNo}*
                </p>
            </div>
        </div>
    );
};
