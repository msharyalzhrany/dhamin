// أسباب البلاغ (المفاتيح تطابق REPORT_REASONS في server/routes/reports.js)
export const REPORT_REASONS: Record<string, { ar: string; en: string }> = {
  payment_fraud: { ar: 'طلب مبلغ أو عربون بطريقة مريبة', en: 'Suspicious request for money or a deposit' },
  fake_listing: { ar: 'إعلان وهمي أو بيانات غير صحيحة', en: 'Fake listing or false details' },
  outside_platform: { ar: 'محاولة إتمام الاتفاق خارج المنصة', en: 'Pushing the deal off the platform' },
  impersonation: { ar: 'انتحال شخصية أو ليس المالك', en: 'Impersonation or not the owner' },
  other: { ar: 'سبب آخر', en: 'Something else' },
};
