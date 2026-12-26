import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | JOBWORK ERP',
  description: 'Privacy Policy for the JOBWORK ERP Android application and web platform.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-10 space-y-6 text-slate-700">
        <div className="border-b border-slate-200 pb-5">
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">JOBWORK ERP</p>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">Privacy Policy</h1>
          <p className="text-xs text-slate-500 mt-2">Last updated: December 26, 2026</p>
        </div>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">1. Overview</h2>
          <p>
            JOBWORK ERP (&ldquo;the App&rdquo;) is a garment job-work, production lot, fabric inventory, and contractor management platform.
            This Privacy Policy explains how we collect, use, and protect information when you use our Android application or web platform.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">2. Information We Collect</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong>Account Information:</strong> User name, email address, role, and encrypted authentication credentials provided by the business owner/administrator.</li>
            <li><strong>Business &amp; Operations Data:</strong> Production lots, contractor details (name, phone number, role), fabric purchase records, payments, deductions, dispatch challans, and activity logs entered by authorized users.</li>
            <li><strong>Optional Camera / Photos:</strong> Only accessed when an authorized user explicitly chooses to scan a register photo or upload a product image.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">3. How We Use Information</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>To authenticate authorized users and enforce role-based access controls.</li>
            <li>To manage garment production tracking, fabric stock, contractor payments, and reports.</li>
            <li>To maintain security audit logs and prevent unauthorized access or data loss.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">4. Data Storage &amp; Security</h2>
          <p>
            All data is transmitted over encrypted HTTPS connections. Authentication uses signed, HttpOnly session cookies.
            We do not sell, rent, or trade user data to third parties or advertisers.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">5. Data Retention &amp; Deletion</h2>
          <p>
            Business records are retained for as long as the organization maintains an active account.
            Authorized owners or users may request account removal or data deletion by contacting us at the email address below.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">6. Contact Us</h2>
          <p>
            For any questions regarding this Privacy Policy or data deletion requests, contact:{' '}
            <a href="mailto:voxai4278@gmail.com" className="text-indigo-600 font-semibold hover:underline">
              voxai4278@gmail.com
            </a>
          </p>
        </section>
      </div>
    </div>
  );
}
