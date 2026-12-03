import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle, CheckCircle, CheckCircle2, Loader2, Info, ArrowRight, ArrowLeft,
  X, ShieldCheck, RefreshCw, Ruler, FileText, CreditCard, Smartphone, Landmark,
  Download, Printer, UserPlus, Calendar, MapPin, Shirt, HeartPulse, Phone, Ticket,
} from 'lucide-react';
import { RecaptchaVerifier, signInWithPhoneNumber, type ConfirmationResult } from 'firebase/auth';
import { auth as firebaseAuth } from '../firebase';
import { useEvents } from '@/lib/queries';
import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api';

declare global {
  interface Window {
    regRecaptchaVerifier?: RecaptchaVerifier;
    regConfirmationResult?: ConfirmationResult;
  }
}

type CheckoutStage = 'form' | 'payment' | 'confirmed';
type PaymentMethod = 'upi' | 'card' | 'netbanking';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const TSHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
const BANKS = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'Punjab National Bank'];

const SIZE_CHART_ROWS = [
  { size: 'XS', chest: '36"', length: '25.5"', shoulder: '16"' },
  { size: 'S', chest: '38"', length: '26.5"', shoulder: '16.8"' },
  { size: 'M', chest: '40"', length: '27.5"', shoulder: '17.5"' },
  { size: 'L', chest: '42"', length: '28.5"', shoulder: '18.3"' },
  { size: 'XL', chest: '44"', length: '29.5"', shoulder: '19"' },
  { size: 'XXL', chest: '46"', length: '30.5"', shoulder: '19.8"' },
  { size: '3XL', chest: '48"', length: '31.5"', shoulder: '20.5"' },
];

interface FormData {
  eventId: string;
  fullName: string;
  email: string;
  mobile: string;
  gender: string;
  dob: string;
  bloodGroup: string;
  city: string;
  state: string;
  pincode: string;
  categoryId: string;
  participationType: 'on-ground' | 'virtual';
  tshirtSize: string;
  emergencyName: string;
  emergencyMobile: string;
  hasIIAMembership: 'yes' | 'no' | null;
  iiaMembershipNumber: string;
  disabilityType: string;
  consentRequired: boolean;
  consentMarketing: boolean;
}

interface ConfirmedReceipt {
  regId: string;
  bib: string;
  txnId: string;
  eventName: string;
  eventDate: string;
  eventVenue: string;
  eventCity: string;
  categoryName: string;
  distanceKm: number;
  participationType: 'on-ground' | 'virtual';
  amountPaid: number;
  paymentMethodLabel: string;
  fullName: string;
  email: string;
  mobile: string;
  gender: string;
  dob: string;
  bloodGroup: string;
  tshirtSize: string;
  city: string;
  state: string;
  pincode: string;
  emergencyName: string;
  emergencyMobile: string;
  createdAt: string;
}

const INITIAL_FORM: FormData = {
  eventId: '',
  fullName: '',
  email: '',
  mobile: '',
  gender: '',
  dob: '',
  bloodGroup: '',
  city: '',
  state: '',
  pincode: '',
  categoryId: '',
  participationType: 'on-ground',
  tshirtSize: '',
  emergencyName: '',
  emergencyMobile: '',
  hasIIAMembership: null,
  iiaMembershipNumber: '',
  disabilityType: '',
  consentRequired: false,
  consentMarketing: false,
};

function formatDateDisplay(dateStr: string) {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export default function Register() {
  const { eventSlug } = useParams();
  const { events, loading: eventsLoading } = useEvents();
  const { user, verifyFirebaseOtp, refreshProfile } = useAuth();
  const formTopRef = useRef<HTMLDivElement>(null);

  const [stage, setStage] = useState<CheckoutStage>('form');
  const [form, setForm] = useState<FormData>(INITIAL_FORM);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ConfirmedReceipt | null>(null);

  // Payment method state for Stage 2
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [upiId, setUpiId] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');
  const [selectedBank, setSelectedBank] = useState(BANKS[0]);

  // OTP state
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [verifiedMobile, setVerifiedMobile] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  // Modals
  const [showSizeChart, setShowSizeChart] = useState(false);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);

  useEffect(() => {
    if (!showSizeChart && !legalModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSizeChart(false);
        setLegalModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSizeChart, legalModal]);

  // Available events: prioritize open events, plus any event explicitly matched by URL slug
  const availableEvents = useMemo(() => {
    const open = events.filter((e) => e.status === 'open');
    if (eventSlug) {
      const slugMatch = events.find((e) => e.slug === eventSlug);
      if (slugMatch && !open.some((e) => e.id === slugMatch.id)) {
        return [slugMatch, ...open];
      }
    }
    return open.length > 0 ? open : events;
  }, [events, eventSlug]);

  // Pre-select event when arriving via /register/:eventSlug
  useEffect(() => {
    if (!events.length || !eventSlug) return;
    const matched = events.find((e) => e.slug === eventSlug);
    if (matched) {
      setForm((f) => ({
        ...f,
        eventId: f.eventId || matched.id,
        participationType: matched.event_type === 'virtual' ? 'virtual' : 'on-ground',
      }));
    }
  }, [events, eventSlug]);

  // Pre-fill profile fields if user is signed in
  useEffect(() => {
    if (!user) return;
    const cleanName = user.name && !user.name.startsWith('Runner ') ? user.name : '';
    const cleanEmail = user.email && !user.email.endsWith('@activeforever.in') ? user.email : '';
    setForm((f) => ({
      ...f,
      fullName: f.fullName || cleanName,
      email: f.email || cleanEmail,
      mobile: f.mobile || user.mobile || '',
      city: f.city || user.city || '',
      dob: f.dob || user.dob || '',
      gender: f.gender || user.gender || '',
    }));
    if (user.mobile) {
      setVerifiedMobile(user.mobile);
    }
  }, [user]);

  // Clean up reCAPTCHA verifier on unmount
  useEffect(() => {
    return () => {
      if (window.regRecaptchaVerifier) {
        try {
          window.regRecaptchaVerifier.clear();
        } catch {
          // ignore cleanup errors
        }
        window.regRecaptchaVerifier = undefined;
      }
    };
  }, []);

  // Countdown for Resend OTP
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const selectedEvent = useMemo(
    () => availableEvents.find((e) => e.id === form.eventId) || null,
    [availableEvents, form.eventId]
  );

  const categories = useMemo(() => selectedEvent?.categories || [], [selectedEvent]);
  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === form.categoryId) || null,
    [categories, form.categoryId]
  );

  const isIIAEvent = selectedEvent?.slug === 'latitude-run-for-uia';
  const supportsBothTypes =
    selectedEvent?.event_type === 'both' && (selectedCategory?.virtual_price_inr || 0) > 0;

  const isMobileVerified = Boolean(
    user && form.mobile.length === 10 && (verifiedMobile === form.mobile || user.mobile === form.mobile)
  );

  const effectiveParticipationType: 'on-ground' | 'virtual' = useMemo(() => {
    if (!selectedEvent) return 'on-ground';
    if (selectedEvent.event_type === 'virtual') return 'virtual';
    if (supportsBothTypes) return form.participationType;
    return 'on-ground';
  }, [selectedEvent, supportsBothTypes, form.participationType]);

  const calculatedFee = useMemo(() => {
    if (!selectedEvent || !selectedCategory) return null;
    if (effectiveParticipationType === 'virtual') {
      return selectedCategory.virtual_price_inr > 0
        ? selectedCategory.virtual_price_inr
        : selectedCategory.price_inr;
    }
    return selectedCategory.price_inr;
  }, [selectedEvent, selectedCategory, effectiveParticipationType]);

  const handleEventChange = (eventId: string) => {
    const nextEvent = availableEvents.find((e) => e.id === eventId);
    setForm((f) => ({
      ...f,
      eventId,
      categoryId: '',
      participationType: nextEvent?.event_type === 'virtual' ? 'virtual' : 'on-ground',
      hasIIAMembership: null,
      iiaMembershipNumber: '',
      disabilityType: '',
    }));
  };

  const getRecaptchaVerifier = () => {
    if (window.regRecaptchaVerifier) {
      try {
        window.regRecaptchaVerifier.clear();
      } catch {
        // ignore
      }
      window.regRecaptchaVerifier = undefined;
    }

    const verifier = new RecaptchaVerifier(firebaseAuth, 'reg-recaptcha-container', {
      size: 'invisible',
      callback: () => {},
      'expired-callback': () => {
        setOtpError('reCAPTCHA expired. Please click Send OTP again.');
      },
    });
    window.regRecaptchaVerifier = verifier;
    return verifier;
  };

  const handleSendOtp = async () => {
    setOtpError('');
    if (!/^[6-9]\d{9}$/.test(form.mobile)) {
      setOtpError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setOtpLoading(true);
    try {
      const verifier = getRecaptchaVerifier();
      const confirmation = await signInWithPhoneNumber(firebaseAuth, `+91${form.mobile}`, verifier);
      setConfirmationResult(confirmation);
      window.regConfirmationResult = confirmation;
      setOtpSent(true);
      setOtp('');
      setCountdown(60);
    } catch (err: unknown) {
      console.error('Firebase send OTP error:', err);
      const firebaseErr = err as { code?: string; message?: string };
      let msg = 'Failed to send OTP. Please check the mobile number and try again.';
      if (firebaseErr.code === 'auth/invalid-phone-number') msg = 'Invalid phone number format.';
      else if (firebaseErr.code === 'auth/too-many-requests') msg = 'Too many requests. Please wait a few minutes.';
      else if (firebaseErr.code === 'auth/quota-exceeded') msg = 'SMS quota exceeded for today. Please try again later.';
      else if (firebaseErr.code === 'auth/captcha-check-failed') msg = 'reCAPTCHA check failed. Please refresh and try again.';
      else if (firebaseErr.message) msg = firebaseErr.message;
      setOtpError(msg);
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setOtpError('');
    const activeConfirmation = confirmationResult || window.regConfirmationResult;
    if (!activeConfirmation) {
      setOtpError('OTP session expired. Please click Send OTP again.');
      setOtpSent(false);
      return;
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      setOtpError('Please enter a valid 6-digit OTP.');
      return;
    }

    setOtpVerifying(true);
    try {
      const userCredential = await activeConfirmation.confirm(otp.trim());
      const idToken = await userCredential.user.getIdToken();
      const { error: backendError } = await verifyFirebaseOtp(idToken, form.fullName.trim() || undefined);
      if (backendError) {
        setOtpError(backendError.message || 'Verification failed.');
        return;
      }
      await refreshProfile();
      setVerifiedMobile(form.mobile);
      setOtpSent(false);
      setOtp('');
    } catch (err: unknown) {
      console.error('Firebase verify OTP error:', err);
      const firebaseErr = err as { code?: string; message?: string };
      let msg = 'Invalid or expired OTP. Please try again.';
      if (firebaseErr.code === 'auth/invalid-verification-code') msg = 'Incorrect OTP entered. Please check and re-enter.';
      else if (firebaseErr.code === 'auth/code-expired') msg = 'OTP expired. Please resend a new OTP.';
      else if (firebaseErr.message) msg = firebaseErr.message;
      setOtpError(msg);
    } finally {
      setOtpVerifying(false);
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToError = () => {
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const validateForm = (): boolean => {
    setError('');
    if (!selectedEvent) {
      setError('Please select an event.');
      scrollToError();
      return false;
    }
    if (selectedEvent.status !== 'open') {
      setError(`Registration is currently ${selectedEvent.status} for ${selectedEvent.name}. Please choose an open event.`);
      scrollToError();
      return false;
    }
    if (!form.fullName.trim()) {
      setError('Please enter your full name.');
      scrollToError();
      return false;
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Please enter a valid email address.');
      scrollToError();
      return false;
    }
    if (!/^[6-9]\d{9}$/.test(form.mobile)) {
      setError('Please enter a valid 10-digit mobile number.');
      scrollToError();
      return false;
    }
    if (!isMobileVerified || !user) {
      setError('Please verify your mobile number using Send OTP before continuing.');
      scrollToError();
      return false;
    }
    if (!form.gender || !form.dob || !form.bloodGroup) {
      setError('Please select your gender, date of birth, and blood group.');
      scrollToError();
      return false;
    }
    if (!form.city.trim() || !form.state.trim() || !/^\d{6}$/.test(form.pincode.trim())) {
      setError('Please enter your city, state, and a valid 6-digit PIN code.');
      scrollToError();
      return false;
    }
    if (!selectedCategory) {
      setError('Please select a race category.');
      scrollToError();
      return false;
    }
    if (!form.tshirtSize) {
      setError('Please select your T-shirt size.');
      scrollToError();
      return false;
    }
    if (isIIAEvent) {
      if (!form.hasIIAMembership) {
        setError('Please select whether you are a member of IIA.');
        scrollToError();
        return false;
      }
      if (form.hasIIAMembership === 'yes' && !form.iiaMembershipNumber.trim()) {
        setError('Please enter your IIA membership number.');
        scrollToError();
        return false;
      }
    }
    if (selectedCategory.slug === 'champions-disability' && !form.disabilityType.trim()) {
      setError('Please specify the type of disability.');
      scrollToError();
      return false;
    }
    if (!form.emergencyName.trim() || !/^\d{10}$/.test(form.emergencyMobile.trim())) {
      setError('Please enter a valid emergency contact name and 10-digit contact number.');
      scrollToError();
      return false;
    }
    if (!form.consentRequired) {
      setError('Please agree to the event terms & conditions and Privacy Notice to continue.');
      scrollToError();
      return false;
    }
    return true;
  };

  // Step 1 -> Step 2 (Review & Payment)
  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setError('');
    setStage('payment');
    scrollToTop();
  };

  // Step 2 -> Step 3 (Confirm & Save to DB -> Runner Pass)
  const handleConfirmRegistration = async () => {
    if (!selectedEvent || !selectedCategory || !user) return;

    const amountPaid = calculatedFee ?? 0;
    const methodLabel =
      amountPaid === 0
        ? 'Free Entry'
        : paymentMethod === 'upi'
        ? `UPI (Test${upiId.trim() ? ` · ${upiId.trim()}` : ''})`
        : paymentMethod === 'card'
        ? `Card (Test${cardNumber.replace(/\D/g, '').length >= 4 ? ` ·••• ${cardNumber.replace(/\D/g, '').slice(-4)}` : ''})`
        : `Net Banking (Test · ${selectedBank})`;

    setSubmitting(true);
    setError('');

    try {
      const nameParts = form.fullName.trim().split(/\s+/);
      const firstName = nameParts[0] || '';
      const middleName = nameParts.length > 2 ? nameParts.slice(1, -1).join(' ') : '';
      const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';

      const regId = `AF${Date.now().toString().slice(-8)}`;
      const bib = `B${Math.floor(1000 + Math.random() * 9000)}`;
      const txnId = `TXN${Date.now().toString().slice(-10)}`;

      const { error: insertError } = await api.from('registrations').insert({
        registration_id: regId,
        user_id: user.id,
        event_id: selectedEvent.id,
        event_name: selectedEvent.name,
        category_id: selectedCategory.id,
        category_name: selectedCategory.name,
        participation_type: effectiveParticipationType,
        bib_number: bib,
        status: 'confirmed',
        payment_status: 'dev-bypassed',
        amount_paid: amountPaid,
        first_name: firstName,
        middle_name: middleName,
        last_name: lastName,
        email: form.email.trim(),
        mobile: form.mobile,
        gender: form.gender,
        dob: form.dob,
        blood_group: form.bloodGroup,
        tshirt_size: form.tshirtSize,
        country: 'India',
        state: form.state.trim(),
        city: form.city.trim(),
        pincode: form.pincode.trim(),
        address: `${form.city.trim()}, ${form.state.trim()} - ${form.pincode.trim()}`,
        nationality: 'Indian',
        occupation: '',
        running_club_member: false,
        medical_professional: false,
        reg_code: '',
        iia_member: isIIAEvent ? form.hasIIAMembership === 'yes' : null,
        iia_membership_number:
          isIIAEvent && form.hasIIAMembership === 'yes' ? form.iiaMembershipNumber.trim() : '',
        id_proof_type: '',
        id_proof_number: '',
        photo_url: '',
        disability_type: form.disabilityType.trim(),
        emergency_contact_1_name: form.emergencyName.trim(),
        emergency_contact_1_mobile: form.emergencyMobile.trim(),
        emergency_contact_1_relation: 'Emergency Contact',
        emergency_contact_2_name: '',
        emergency_contact_2_mobile: '',
        emergency_contact_2_relation: '',
        hear_about: '',
        transport_mode: '',
        consent_medical: form.consentRequired,
        consent_waiver: form.consentRequired,
        consent_true_info: form.consentRequired,
        consent_emergency_care: form.consentRequired,
        consent_whatsapp: form.consentMarketing,
        consent_marketing: form.consentMarketing,
      });

      if (insertError) throw insertError;

      setReceipt({
        regId,
        bib,
        txnId,
        eventName: selectedEvent.name,
        eventDate: selectedEvent.date,
        eventVenue: selectedEvent.venue,
        eventCity: selectedEvent.city,
        categoryName: selectedCategory.name,
        distanceKm: selectedCategory.distance_km,
        participationType: effectiveParticipationType,
        amountPaid,
        paymentMethodLabel: methodLabel,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        mobile: form.mobile,
        gender: form.gender,
        dob: form.dob,
        bloodGroup: form.bloodGroup,
        tshirtSize: form.tshirtSize,
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
        emergencyName: form.emergencyName.trim(),
        emergencyMobile: form.emergencyMobile.trim(),
        createdAt: new Date().toISOString(),
      });
      setStage('confirmed');
      scrollToTop();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed. Please try again.');
      scrollToError();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterAnother = () => {
    setForm({
      ...INITIAL_FORM,
      eventId: selectedEvent?.id || '',
      participationType: selectedEvent?.event_type === 'virtual' ? 'virtual' : 'on-ground',
      mobile: user?.mobile || '',
    });
    setReceipt(null);
    setError('');
    setStage('form');
    scrollToTop();
  };

  if (eventsLoading) {
    return (
      <div className="min-h-screen bg-ink-50 flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-4 border-amber-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (stage === 'confirmed' && receipt) {
    return (
      <RunnerPassScreen
        receipt={receipt}
        onRegisterAnother={handleRegisterAnother}
      />
    );
  }

  if (stage === 'payment' && selectedEvent && selectedCategory) {
    return (
      <div className="min-h-screen bg-ink-50">
        <div ref={formTopRef} className="container-max py-6 sm:py-8 max-w-4xl">
          <div className="mb-6">
            <button
              type="button"
              onClick={() => { setError(''); setStage('form'); scrollToTop(); }}
              className="text-sm font-medium text-ink-500 hover:text-amber-600 mb-2 inline-flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" /> Edit Registration Details
            </button>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-950 font-display tracking-tight">
              Review &amp; Payment
            </h1>
            <p className="text-xs sm:text-sm text-ink-500 mt-1">
              Verify your registration summary and complete payment to generate your BIB &amp; Runner Pass.
            </p>
          </div>
          <CheckoutProgress currentStep={2} />

          {error && (
            <div className="flex items-center gap-3 rounded-xl bg-red-50 border border-red-200 p-4 mb-6 animate-slide-down">
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
              <p className="text-sm text-red-700 font-medium">{error}</p>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 sm:gap-6 items-start">
            {/* Left: Summary */}
            <div className="lg:col-span-3 space-y-5 min-w-0">
              <div className="card p-4 sm:p-6">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-ink-100">
                  <h2 className="text-base sm:text-lg font-display font-bold text-ink-900">Event &amp; Category</h2>
                  <button
                    type="button"
                    onClick={() => { setError(''); setStage('form'); scrollToTop(); }}
                    className="text-xs font-semibold text-amber-600 hover:text-amber-700"
                  >
                    Change
                  </button>
                </div>
                <div className="space-y-3 text-sm">
                  <div className="font-display font-bold text-base text-ink-900 break-words">{selectedEvent.name}</div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      {formatDateDisplay(selectedEvent.date)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      {selectedEvent.venue ? `${selectedEvent.venue}, ` : ''}{selectedEvent.city}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-2">
                    <div className="rounded-xl bg-ink-50 p-3 min-w-0">
                      <div className="text-[11px] uppercase tracking-wider text-ink-400 font-semibold">Category</div>
                      <div className="font-semibold text-ink-900 mt-0.5 text-xs sm:text-sm break-words">{selectedCategory.name}</div>
                    </div>
                    <div className="rounded-xl bg-ink-50 p-3 min-w-0">
                      <div className="text-[11px] uppercase tracking-wider text-ink-400 font-semibold">Entry Type</div>
                      <div className="font-semibold text-ink-900 capitalize mt-0.5 text-xs sm:text-sm">
                        {effectiveParticipationType.replace('-', ' ')}
                      </div>
                    </div>
                    <div className="col-span-2 sm:col-span-1 rounded-xl bg-ink-50 p-3 min-w-0">
                      <div className="text-[11px] uppercase tracking-wider text-ink-400 font-semibold">T-Shirt Size</div>
                      <div className="font-semibold text-ink-900 mt-0.5 text-xs sm:text-sm">{form.tshirtSize}</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="card p-4 sm:p-6">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-ink-100">
                  <h2 className="text-base sm:text-lg font-display font-bold text-ink-900">Runner Details</h2>
                  <button
                    type="button"
                    onClick={() => { setError(''); setStage('form'); scrollToTop(); }}
                    className="text-xs font-semibold text-amber-600 hover:text-amber-700"
                  >
                    Edit
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
                  <div className="min-w-0">
                    <div className="text-xs text-ink-400 font-semibold">Full Name</div>
                    <div className="text-ink-800 font-medium break-words">{form.fullName}</div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-ink-400 font-semibold">Mobile Number</div>
                    <div className="text-ink-800 font-medium inline-flex flex-wrap items-center gap-1.5">
                      <span>+91 {form.mobile}</span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5 font-semibold">
                        <CheckCircle2 className="h-3 w-3" /> Verified
                      </span>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-ink-400 font-semibold">Email Address</div>
                    <div className="text-ink-800 font-medium break-all">{form.email}</div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-ink-400 font-semibold">Gender · DOB · Blood Group</div>
                    <div className="text-ink-800 font-medium capitalize">
                      {form.gender} · {form.dob} · {form.bloodGroup}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-ink-400 font-semibold">Location</div>
                    <div className="text-ink-800 font-medium break-words">
                      {form.city}, {form.state} — {form.pincode}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-ink-400 font-semibold">Emergency Contact</div>
                    <div className="text-ink-800 font-medium break-words">
                      {form.emergencyName} ({form.emergencyMobile})
                    </div>
                  </div>
                  {isIIAEvent && (
                    <div className="min-w-0">
                      <div className="text-xs text-ink-400 font-semibold">IIA Membership</div>
                      <div className="text-ink-800 font-medium">
                        {form.hasIIAMembership === 'yes' ? `Yes (${form.iiaMembershipNumber})` : 'No'}
                      </div>
                    </div>
                  )}
                  {selectedCategory.slug === 'champions-disability' && form.disabilityType && (
                    <div className="min-w-0">
                      <div className="text-xs text-ink-400 font-semibold">Disability Type</div>
                      <div className="text-ink-800 font-medium break-words">{form.disabilityType}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Payment Checkout */}
            <div className="lg:col-span-2 space-y-5 min-w-0">
              <div className="card p-4 sm:p-6 lg:sticky lg:top-24">
                <h2 className="text-base sm:text-lg font-display font-bold text-ink-900 mb-4">Payment Summary</h2>

                <div className="space-y-2.5 text-sm pb-4 border-b border-ink-100">
                  <div className="flex items-start justify-between gap-3 text-ink-600">
                    <span className="min-w-0 break-words">{selectedCategory.name}</span>
                    <span className="font-semibold text-ink-900 shrink-0">
                      {calculatedFee && calculatedFee > 0
                        ? `Rs. ${calculatedFee.toLocaleString('en-IN')}`
                        : 'Free'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-ink-600">
                    <span>Platform &amp; Convenience Fee</span>
                    <span className="font-semibold text-emerald-600 shrink-0">Rs. 0</span>
                  </div>
                </div>

                <div className="flex items-center justify-between py-4 border-b border-ink-100 mb-5">
                  <span className="font-display font-bold text-ink-900">Total Payable</span>
                  <span className="font-display font-extrabold text-2xl text-amber-600">
                    {calculatedFee && calculatedFee > 0
                      ? `Rs. ${calculatedFee.toLocaleString('en-IN')}`
                      : 'Free'}
                  </span>
                </div>

                {calculatedFee && calculatedFee > 0 ? (
                  <>
                    <div className="mb-4">
                      <span className="label-field mb-2">Choose Payment Method</span>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { id: 'upi' as const, label: 'UPI', icon: Smartphone },
                          { id: 'card' as const, label: 'Card', icon: CreditCard },
                          { id: 'netbanking' as const, label: 'NetBank', icon: Landmark },
                        ].map((m) => {
                          const active = paymentMethod === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setPaymentMethod(m.id)}
                              className={`flex flex-col items-center justify-center gap-1 rounded-xl border-2 py-2.5 px-2 text-xs font-bold transition-all ${
                                active
                                  ? 'border-amber-500 bg-amber-50 text-amber-800'
                                  : 'border-ink-200 bg-white text-ink-600 hover:border-ink-300'
                              }`}
                            >
                              <m.icon className="h-4 w-4" />
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {paymentMethod === 'upi' && (
                      <div className="mb-4 animate-slide-down">
                        <label htmlFor="pay-upi" className="text-xs font-semibold text-ink-600 block mb-1">
                          UPI ID (optional in Test Mode)
                        </label>
                        <input
                          id="pay-upi"
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          className="input-field py-2.5 text-base sm:text-sm"
                          placeholder="e.g. runner@okicici"
                        />
                      </div>
                    )}

                    {paymentMethod === 'card' && (
                      <div className="space-y-2.5 mb-4 animate-slide-down">
                        <div>
                          <label htmlFor="pay-card" className="text-xs font-semibold text-ink-600 block mb-1">
                            Card Number (optional in Test Mode)
                          </label>
                          <input
                            id="pay-card"
                            type="text"
                            inputMode="numeric"
                            value={cardNumber}
                            onChange={(e) => setCardNumber(e.target.value.replace(/[^\d\s]/g, '').slice(0, 19))}
                            className="input-field py-2 text-base sm:text-sm"
                            placeholder="4242 4242 4242 4242"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value.slice(0, 5))}
                            className="input-field py-2 text-base sm:text-sm"
                            placeholder="MM/YY"
                          />
                          <input
                            type="password"
                            inputMode="numeric"
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            className="input-field py-2 text-base sm:text-sm"
                            placeholder="CVV"
                          />
                        </div>
                        <input
                          type="text"
                          value={cardName}
                          onChange={(e) => setCardName(e.target.value)}
                          className="input-field py-2 text-base sm:text-sm"
                          placeholder="Name on card"
                        />
                      </div>
                    )}

                    {paymentMethod === 'netbanking' && (
                      <div className="mb-4 animate-slide-down">
                        <label htmlFor="pay-bank" className="text-xs font-semibold text-ink-600 block mb-1">
                          Select Bank
                        </label>
                        <select
                          id="pay-bank"
                          value={selectedBank}
                          onChange={(e) => setSelectedBank(e.target.value)}
                          className="input-field py-2.5 text-base sm:text-sm"
                        >
                          {BANKS.map((b) => (
                            <option key={b} value={b}>{b}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 mb-4 text-xs text-emerald-800 font-medium">
                    No payment required for this category. Click below to confirm your registration and generate your BIB.
                  </div>
                )}

                <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200/80 px-3.5 py-2.5 mb-4">
                  <Info className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-800">
                    <span className="font-bold">DEV / TEST MODE:</span> Live payment gateway is not connected yet.
                    Clicking confirm simulates test checkout without charging any money.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmRegistration}
                  disabled={submitting}
                  className="btn-primary w-full rounded-xl py-3.5 text-sm sm:text-base font-bold"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" /> Confirming...
                    </>
                  ) : calculatedFee && calculatedFee > 0 ? (
                    <>
                      Pay Rs. {calculatedFee.toLocaleString('en-IN')} &amp; Confirm <ArrowRight className="h-5 w-5" />
                    </>
                  ) : (
                    <>
                      Confirm Registration <ArrowRight className="h-5 w-5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ink-50">
      {/* Single-Page Registration Form */}
      <div ref={formTopRef} className="container-max py-6 sm:py-10 max-w-3xl">
        <div className="mb-6">
          <Link
            to={selectedEvent ? `/events/${selectedEvent.slug}` : '/events'}
            className="text-sm font-medium text-ink-500 hover:text-amber-600 mb-2 inline-block transition-colors"
          >
            ← {selectedEvent ? selectedEvent.name : 'All Events'}
          </Link>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-ink-950 font-display tracking-tight">
            Register for a run
          </h1>
          <p className="text-xs sm:text-base text-ink-500 mt-1.5">
            Fill in your details below. Fields marked * are required.
          </p>
        </div>
        {/* Invisible reCAPTCHA container for Firebase OTP */}
        <div id="reg-recaptcha-container" />

        {error && (
          <div className="flex items-center gap-3 rounded-xl bg-red-50 border border-red-200 p-4 mb-6 animate-slide-down">
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
            <p className="text-sm text-red-700 font-medium">{error}</p>
          </div>
        )}

        <form onSubmit={handleProceedToPayment} noValidate className="card p-4 sm:p-6 md:p-8 space-y-5">
          {/* Event Selection */}
          <div className="min-w-0">
            <label htmlFor="reg-event" className="label-field">
              Select Event *
            </label>
            <select
              id="reg-event"
              value={form.eventId}
              onChange={(e) => handleEventChange(e.target.value)}
              className="input-field max-w-full"
              required
            >
              <option value="">Select an event</option>
              {availableEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                  {ev.city ? ` — ${ev.city}` : ''}
                  {ev.status !== 'open' ? ` (${ev.status})` : ''}
                </option>
              ))}
            </select>
            {selectedEvent && selectedEvent.status !== 'open' && (
              <p className="mt-1.5 text-xs font-medium text-red-600">
                Registration for this event is currently {selectedEvent.status}.
              </p>
            )}
          </div>

          {/* Full Name */}
          <div>
            <label htmlFor="reg-fullname" className="label-field">
              Full Name *
            </label>
            <input
              id="reg-fullname"
              type="text"
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              className="input-field"
              placeholder="e.g. Priya Sharma"
              required
            />
          </div>

          {/* Email Address */}
          <div>
            <label htmlFor="reg-email" className="label-field">
              Email Address *
            </label>
            <input
              id="reg-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="input-field"
              placeholder="you@example.com"
              required
            />
          </div>

          {/* Mobile Number + Send OTP */}
          <div>
            <label htmlFor="reg-mobile" className="label-field">
              Mobile Number *
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1 min-w-0">
                <input
                  id="reg-mobile"
                  type="tel"
                  value={form.mobile}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setForm((f) => ({ ...f, mobile: digits }));
                    if (digits !== verifiedMobile) {
                      setOtpSent(false);
                      setOtp('');
                    }
                    setOtpError('');
                  }}
                  className={`input-field ${isMobileVerified ? 'pr-24 border-emerald-400 focus:border-emerald-500' : ''}`}
                  placeholder="10-digit mobile number"
                  maxLength={10}
                  required
                />
                {isMobileVerified && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                  </span>
                )}
              </div>

              {!isMobileVerified && (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={otpLoading || form.mobile.length !== 10 || countdown > 0}
                  className="shrink-0 rounded-xl bg-ink-200 hover:bg-ink-900 hover:text-white disabled:opacity-50 disabled:hover:bg-ink-200 disabled:hover:text-ink-700 text-ink-800 font-bold text-xs tracking-wider uppercase px-5 py-3.5 transition-colors flex items-center justify-center gap-2"
                >
                  {otpLoading ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Sending...
                    </>
                  ) : countdown > 0 ? (
                    `Resend (${countdown}s)`
                  ) : (
                    'SEND OTP'
                  )}
                </button>
              )}
            </div>

            {otpError && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{otpError}</p>
            )}

            {/* Inline OTP Verification Box */}
            {otpSent && !isMobileVerified && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 animate-slide-down">
                <p className="text-xs font-medium text-ink-700 mb-2.5">
                  Enter the 6-digit OTP sent to <span className="font-bold">+91 {form.mobile}</span>
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="input-field py-2.5 text-center font-mono tracking-widest text-base w-full sm:w-44"
                    placeholder="••••••"
                    maxLength={6}
                  />
                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    disabled={otpVerifying || otp.length !== 6}
                    className="btn-primary w-full sm:w-auto rounded-xl py-2.5 px-5 text-sm"
                  >
                    {otpVerifying ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" /> Verifying...
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" /> Verify OTP
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Gender, Date of Birth, Blood Group */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="min-w-0">
              <label htmlFor="reg-gender" className="label-field">
                Gender *
              </label>
              <select
                id="reg-gender"
                value={form.gender}
                onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}
                className="input-field"
                required
              >
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="reg-dob" className="label-field">
                Date of Birth *
              </label>
              <input
                id="reg-dob"
                type="date"
                max={new Date().toISOString().split('T')[0]}
                value={form.dob}
                onChange={(e) => setForm((f) => ({ ...f, dob: e.target.value }))}
                className="input-field min-w-0 appearance-none"
                required
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-1 min-w-0">
              <label htmlFor="reg-blood" className="label-field">
                Blood Group *
              </label>
              <select
                id="reg-blood"
                value={form.bloodGroup}
                onChange={(e) => setForm((f) => ({ ...f, bloodGroup: e.target.value }))}
                className="input-field"
                required
              >
                <option value="">Select blood group</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* City, State, Pincode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="min-w-0">
              <label htmlFor="reg-city" className="label-field">
                City *
              </label>
              <input
                id="reg-city"
                type="text"
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                className="input-field"
                placeholder="e.g. Jamshedpur"
                required
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="reg-state" className="label-field">
                State *
              </label>
              <input
                id="reg-state"
                type="text"
                value={form.state}
                onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                className="input-field"
                placeholder="e.g. Jharkhand"
                required
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-1 min-w-0">
              <label htmlFor="reg-pincode" className="label-field">
                Pincode *
              </label>
              <input
                id="reg-pincode"
                type="text"
                inputMode="numeric"
                value={form.pincode}
                onChange={(e) =>
                  setForm((f) => ({ ...f, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }))
                }
                className="input-field"
                placeholder="6-digit PIN code"
                maxLength={6}
                required
              />
            </div>
          </div>

          {/* Race Category & T-Shirt Size */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="min-w-0">
              <label htmlFor="reg-category" className="label-field">
                Race Category *
              </label>
              <select
                id="reg-category"
                value={form.categoryId}
                onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value, disabilityType: '' }))}
                disabled={!selectedEvent}
                className="input-field max-w-full disabled:bg-ink-50 disabled:text-ink-400"
                required
              >
                <option value="">{selectedEvent ? 'Select category' : 'Select an event first'}</option>
                {categories.map((cat) => {
                  const displayPrice =
                    selectedEvent?.event_type === 'virtual'
                      ? cat.virtual_price_inr || cat.price_inr
                      : cat.price_inr;
                  return (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                      {cat.distance_km ? ` (${cat.distance_km} km)` : ''}
                      {displayPrice > 0 ? ` — Rs. ${displayPrice}` : ' — Free'}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="reg-tshirt" className="label-field mb-0">
                  T-Shirt Size *
                </label>
                <button
                  type="button"
                  onClick={() => setShowSizeChart(true)}
                  className="text-xs font-semibold text-amber-600 hover:text-amber-700 underline underline-offset-2"
                >
                  View Size Chart
                </button>
              </div>
              <select
                id="reg-tshirt"
                value={form.tshirtSize}
                onChange={(e) => setForm((f) => ({ ...f, tshirtSize: e.target.value }))}
                className="input-field"
                required
              >
                <option value="">Select size</option>
                {TSHIRT_SIZES.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Participation Mode toggle if event supports both on-ground and virtual */}
          {supportsBothTypes && selectedCategory && (
            <div className="rounded-xl border border-ink-100 bg-ink-50/70 p-4 animate-slide-down">
              <span className="label-field mb-2">Participation Mode *</span>
              <div className="grid grid-cols-2 gap-3">
                {(['on-ground', 'virtual'] as const).map((mode) => {
                  const modePrice =
                    mode === 'on-ground'
                      ? selectedCategory.price_inr
                      : selectedCategory.virtual_price_inr;
                  const active = form.participationType === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, participationType: mode }))}
                      className={`rounded-xl border-2 px-4 py-2.5 text-left transition-all ${
                        active
                          ? 'border-amber-500 bg-amber-50 text-ink-900'
                          : 'border-ink-200 bg-white text-ink-600 hover:border-ink-300'
                      }`}
                    >
                      <div className="text-sm font-bold capitalize">{mode.replace('-', ' ')}</div>
                      <div className="text-xs text-ink-500">
                        {modePrice > 0 ? `Rs. ${modePrice.toLocaleString('en-IN')}` : 'Free'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Conditional: IIA Membership for latitude-run-for-uia */}
          {isIIAEvent && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-3 animate-slide-down">
              <div>
                <span className="label-field mb-2">Are you a member of IIA? *</span>
                <div className="grid grid-cols-2 gap-3">
                  {(['yes', 'no'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, hasIIAMembership: opt }))}
                      className={`rounded-xl border-2 py-2.5 text-sm font-bold transition-all ${
                        form.hasIIAMembership === opt
                          ? 'border-amber-500 bg-amber-50 text-amber-800'
                          : 'border-ink-200 bg-white text-ink-600 hover:border-ink-300'
                      }`}
                    >
                      {opt === 'yes' ? 'Yes' : 'No'}
                    </button>
                  ))}
                </div>
              </div>
              {form.hasIIAMembership === 'yes' && (
                <div>
                  <label htmlFor="reg-iia-no" className="label-field">
                    IIA Membership No. *
                  </label>
                  <input
                    id="reg-iia-no"
                    type="text"
                    value={form.iiaMembershipNumber}
                    onChange={(e) => setForm((f) => ({ ...f, iiaMembershipNumber: e.target.value }))}
                    className="input-field bg-white"
                    placeholder="Enter your IIA Membership No."
                    required
                  />
                </div>
              )}
            </div>
          )}

          {/* Conditional: Champions with Disability */}
          {selectedCategory?.slug === 'champions-disability' && (
            <div className="animate-slide-down">
              <label htmlFor="reg-disability" className="label-field">
                Type of Disability *
              </label>
              <input
                id="reg-disability"
                type="text"
                value={form.disabilityType}
                onChange={(e) => setForm((f) => ({ ...f, disabilityType: e.target.value }))}
                className="input-field"
                placeholder="e.g. Visual, Mobility, etc."
                required
              />
            </div>
          )}

          {/* Emergency Contact Name & Number */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-emerg-name" className="label-field">
                Emergency Contact Name *
              </label>
              <input
                id="reg-emerg-name"
                type="text"
                value={form.emergencyName}
                onChange={(e) => setForm((f) => ({ ...f, emergencyName: e.target.value }))}
                className="input-field"
                placeholder="Full name"
                required
              />
            </div>

            <div>
              <label htmlFor="reg-emerg-mobile" className="label-field">
                Emergency Contact Number *
              </label>
              <input
                id="reg-emerg-mobile"
                type="tel"
                inputMode="numeric"
                value={form.emergencyMobile}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    emergencyMobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                  }))
                }
                className="input-field"
                placeholder="10-digit number"
                maxLength={10}
                required
              />
            </div>
          </div>

          {/* Registration Fee */}
          <div>
            <div className="label-field">Registration Fee</div>
            <div className="rounded-xl border border-ink-200 bg-ink-50/70 px-4 py-3.5">
              {selectedEvent && selectedCategory ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-ink-800">
                      {selectedEvent.name} · {selectedCategory.name}
                    </div>
                    <div className="text-xs text-ink-500 capitalize">
                      {effectiveParticipationType.replace('-', ' ')} entry
                      {selectedCategory.distance_km ? ` · ${selectedCategory.distance_km} km` : ''}
                    </div>
                  </div>
                  <div className="text-xl font-display font-extrabold text-amber-600">
                    {calculatedFee && calculatedFee > 0
                      ? `Rs. ${calculatedFee.toLocaleString('en-IN')}`
                      : 'Free'}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-ink-500">
                  Select an event and race category to see the fee
                </p>
              )}
            </div>
          </div>

          {/* Consent Checkboxes */}
          <div className="space-y-3 pt-1">
            <label className="flex items-start gap-3 py-1 cursor-pointer">
              <input
                type="checkbox"
                checked={form.consentRequired}
                onChange={(e) => setForm((f) => ({ ...f, consentRequired: e.target.checked }))}
                className="mt-0.5 h-5 w-5 rounded border-ink-300 text-amber-500 focus:ring-amber-400 shrink-0"
                required
              />
              <span className="text-sm text-ink-700 leading-snug">
                I agree to the event{' '}
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="text-amber-600 hover:text-amber-700 underline underline-offset-2 font-medium"
                >
                  terms &amp; conditions
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="text-amber-600 hover:text-amber-700 underline underline-offset-2 font-medium"
                >
                  Privacy Notice
                </button>
                , and confirm the details above are accurate. *
              </span>
            </label>

            <label className="flex items-start gap-3 py-1 cursor-pointer">
              <input
                type="checkbox"
                checked={form.consentMarketing}
                onChange={(e) => setForm((f) => ({ ...f, consentMarketing: e.target.checked }))}
                className="mt-0.5 h-5 w-5 rounded border-ink-300 text-amber-500 focus:ring-amber-400 shrink-0"
              />
              <span className="text-sm text-ink-600 leading-snug">
                I agree to provide my details for sports related promotion and marketing of other events
                or services conducted by Active Forever. (optional)
              </span>
            </label>
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              className="btn-primary w-full rounded-xl py-3.5 text-sm sm:text-base font-bold"
            >
              {calculatedFee && calculatedFee > 0
                ? `Complete Registration — Rs. ${calculatedFee.toLocaleString('en-IN')}`
                : 'Complete Registration'}{' '}
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </form>
      </div>

      {/* T-Shirt Size Chart Modal */}
      {showSizeChart && (
        <div
          className="fixed inset-0 z-[100] bg-ink-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowSizeChart(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="T-Shirt Size Chart"
            className="card rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6 w-full max-w-lg max-h-[85dvh] overflow-y-auto overscroll-contain animate-slide-down"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Ruler className="h-5 w-5 text-amber-500" />
                <h2 className="text-lg font-display font-bold text-ink-900">T-Shirt Size Chart</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSizeChart(false)}
                className="btn-ghost h-11 w-11 p-0"
                aria-label="Close size chart"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-ink-500 mb-4">
              Standard unisex dri-fit running tee measurements (in inches). Tolerance ±0.5&quot;.
            </p>
            <div className="overflow-x-auto rounded-xl border border-ink-100">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="bg-ink-900 text-white">
                    <th className="px-3 sm:px-4 py-2.5 text-left font-semibold">Size</th>
                    <th className="px-3 sm:px-4 py-2.5 text-left font-semibold">Chest</th>
                    <th className="px-3 sm:px-4 py-2.5 text-left font-semibold">Length</th>
                    <th className="px-3 sm:px-4 py-2.5 text-left font-semibold">Shoulder</th>
                  </tr>
                </thead>
                <tbody>
                  {SIZE_CHART_ROWS.map((row, idx) => (
                    <tr key={row.size} className={idx % 2 === 0 ? 'bg-ink-50' : 'bg-white'}>
                      <td className="px-3 sm:px-4 py-2.5 font-bold text-ink-900">{row.size}</td>
                      <td className="px-3 sm:px-4 py-2.5 text-ink-700">{row.chest}</td>
                      <td className="px-3 sm:px-4 py-2.5 text-ink-700">{row.length}</td>
                      <td className="px-3 sm:px-4 py-2.5 text-ink-700">{row.shoulder}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Terms & Privacy Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-[100] bg-ink-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setLegalModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={legalModal === 'terms' ? 'Event Terms & Conditions' : 'Privacy Notice'}
            className="card rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6 w-full max-w-lg max-h-[85dvh] overflow-y-auto overscroll-contain animate-slide-down"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-amber-500" />
                <h2 className="text-lg font-display font-bold text-ink-900">
                  {legalModal === 'terms' ? 'Event Terms & Conditions' : 'Privacy Notice'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="btn-ghost h-11 w-11 p-0"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {legalModal === 'terms' ? (
              <ul className="space-y-2.5 text-sm text-ink-600 leading-relaxed list-disc pl-5">
                <li>I confirm I am medically fit to participate in the selected race category and have reviewed safety guidelines.</li>
                <li>Entries are non-transferable and non-refundable once confirmed, except as specified under event rules.</li>
                <li>I agree to abide by race official instructions, route marshals, and carry a valid government photo ID at BIB collection.</li>
                <li>I consent to emergency medical care administration on the course if required.</li>
              </ul>
            ) : (
              <p className="text-sm text-ink-600 leading-relaxed">
                Active Forever collects your personal, emergency contact, and medical blood-group information strictly
                to administer event participation, BIB allocation, timing results, and on-course medical safety. Your
                information will not be sold to third parties.
              </p>
            )}
            <div className="mt-6 flex justify-end">
              <button type="button" onClick={() => setLegalModal(null)} className="btn-primary w-full sm:w-auto py-2.5 px-6 text-sm">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CheckoutProgress({ currentStep }: { currentStep: 2 | 3 }) {
  const steps = [
    { num: 1, label: 'Registration' },
    { num: 2, label: 'Review & Pay' },
    { num: 3, label: 'Runner Pass' },
  ];
  return (
    <div className="flex items-start sm:items-center justify-between mb-6 sm:mb-8 print:hidden">
      {steps.map((s, idx) => {
        const done = currentStep > s.num || (currentStep === 3 && s.num === 3);
        const active = currentStep === s.num;
        return (
          <div key={s.num} className={`flex items-center ${idx < steps.length - 1 ? 'flex-1' : ''}`}>
            <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2.5 min-w-0">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold shrink-0 ${
                  done
                    ? 'bg-emerald-500 text-white'
                    : active
                    ? 'bg-amber-500 text-white'
                    : 'bg-ink-200 text-ink-500'
                }`}
              >
                {done ? '✓' : s.num}
              </div>
              <span
                className={`text-[11px] sm:text-sm font-semibold text-center sm:text-left sm:whitespace-nowrap leading-tight ${
                  done || active ? 'text-ink-900' : 'text-ink-400'
                }`}
              >
                {s.label}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div className={`flex-1 h-0.5 mx-2 sm:mx-3 mt-4 sm:mt-0 ${currentStep > s.num ? 'bg-emerald-500' : 'bg-ink-200'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function RunnerPassScreen({
  receipt,
  onRegisterAnother,
}: {
  receipt: ConfirmedReceipt;
  onRegisterAnother: () => void;
}) {
  const navigate = useNavigate();

  const downloadReceipt = () => {
    const content = `
ACTIVE FOREVER — OFFICIAL RUNNER PASS & RECEIPT
=================================================

Registration ID : ${receipt.regId}
BIB Number      : ${receipt.bib}
Transaction Ref : ${receipt.txnId}
Status          : CONFIRMED
Payment Method  : ${receipt.paymentMethodLabel}
Payment Status  : DEV / TEST MODE (Payment bypassed)
Amount          : ${receipt.amountPaid > 0 ? `Rs. ${receipt.amountPaid}` : 'Free'}

EVENT DETAILS
-------------
Event           : ${receipt.eventName}
Date            : ${formatDateDisplay(receipt.eventDate)}
Venue           : ${receipt.eventVenue ? `${receipt.eventVenue}, ` : ''}${receipt.eventCity}
Race Category   : ${receipt.categoryName}${receipt.distanceKm ? ` (${receipt.distanceKm} km)` : ''}
Participation   : ${receipt.participationType}
T-Shirt Size    : ${receipt.tshirtSize}

RUNNER DETAILS
--------------
Full Name       : ${receipt.fullName}
Mobile          : +91 ${receipt.mobile}
Email           : ${receipt.email}
Gender / DOB    : ${receipt.gender} / ${receipt.dob}
Blood Group     : ${receipt.bloodGroup}
Address         : ${receipt.city}, ${receipt.state} - ${receipt.pincode}
Emergency       : ${receipt.emergencyName} (${receipt.emergencyMobile})

Registered On   : ${new Date(receipt.createdAt).toLocaleString('en-IN')}

Please bring a valid government photo ID and this Registration ID to collect your BIB and kit.
Active Forever — Jamshedpur, Jharkhand, India
`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AF-RunnerPass-${receipt.regId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-ink-50 py-6 sm:py-10 print:bg-white print:py-0">
      <div className="container-max max-w-3xl">
        <CheckoutProgress currentStep={3} />

        {/* Success Header */}
        <div className="text-center mb-6 sm:mb-8 print:mb-4">
          <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mx-auto mb-3 sm:mb-4 print:hidden">
            <CheckCircle className="h-8 w-8 sm:h-9 sm:w-9" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-ink-900">
            Registration Confirmed!
          </h1>
          <p className="text-xs sm:text-base text-ink-500 mt-1">
            Your Official Runner Pass &amp; Receipt for{' '}
            <span className="font-semibold text-ink-800">{receipt.eventName}</span> is ready.
          </p>
        </div>

        {/* Official Runner Pass Card */}
        <div className="card overflow-hidden border border-ink-200 print:shadow-none print:border-ink-300">
          {/* Dark Pass Header */}
          <div className="bg-ink-950 text-white p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400 mb-1">
                <Ticket className="h-3.5 w-3.5 shrink-0" /> Official Runner Pass
              </div>
              <h2 className="text-lg sm:text-xl font-display font-extrabold text-white break-words">{receipt.eventName}</h2>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-300 mt-2">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  {formatDateDisplay(receipt.eventDate)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  {receipt.eventVenue ? `${receipt.eventVenue}, ` : ''}{receipt.eventCity}
                </span>
              </div>
            </div>
            <span className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Confirmed
            </span>
          </div>

          {/* Key Identifiers Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 p-4 sm:p-6 bg-amber-50/50 border-b border-dashed border-ink-200">
            <div className="rounded-xl bg-white border border-ink-100 p-3 sm:p-3.5 min-w-0">
              <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-ink-400">Registration ID</div>
              <div className="font-mono font-extrabold text-ink-900 text-sm sm:text-base mt-1 break-all">{receipt.regId}</div>
            </div>
            <div className="rounded-xl bg-amber-100/70 border border-amber-200 p-3 sm:p-3.5 min-w-0">
              <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-amber-700">BIB Number</div>
              <div className="font-mono font-extrabold text-amber-800 text-sm sm:text-base mt-1">{receipt.bib}</div>
            </div>
            <div className="rounded-xl bg-white border border-ink-100 p-3 sm:p-3.5 min-w-0">
              <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-ink-400">Race Category</div>
              <div className="font-bold text-ink-900 text-xs sm:text-sm mt-1 break-words">
                {receipt.categoryName}
                {receipt.distanceKm ? ` (${receipt.distanceKm} km)` : ''}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-ink-100 p-3 sm:p-3.5 min-w-0">
              <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-ink-400">T-Shirt Size</div>
              <div className="font-bold text-ink-900 text-sm sm:text-base mt-1 inline-flex items-center gap-1.5">
                <Shirt className="h-4 w-4 text-amber-500 shrink-0" /> {receipt.tshirtSize}
              </div>
            </div>
          </div>

          {/* Runner & Payment Details */}
          <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-400 mb-3">
                Participant Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 text-sm">
                <div className="min-w-0">
                  <div className="text-xs text-ink-400">Full Name</div>
                  <div className="font-semibold text-ink-900 break-words">{receipt.fullName}</div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-ink-400">Mobile</div>
                  <div className="font-semibold text-ink-900">+91 {receipt.mobile}</div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-ink-400">Email</div>
                  <div className="font-semibold text-ink-900 break-all">{receipt.email}</div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-ink-400">Gender &amp; DOB</div>
                  <div className="font-semibold text-ink-900 capitalize">{receipt.gender} · {receipt.dob}</div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-ink-400">Blood Group</div>
                  <div className="font-semibold text-ink-900 inline-flex items-center gap-1">
                    <HeartPulse className="h-3.5 w-3.5 text-red-500 shrink-0" /> {receipt.bloodGroup}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-ink-400">City / State / PIN</div>
                  <div className="font-semibold text-ink-900 break-words">
                    {receipt.city}, {receipt.state} — {receipt.pincode}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-ink-400">Participation Mode</div>
                  <div className="font-semibold text-ink-900 capitalize">
                    {receipt.participationType.replace('-', ' ')}
                  </div>
                </div>
                <div className="sm:col-span-2 min-w-0">
                  <div className="text-xs text-ink-400">Emergency Contact</div>
                  <div className="font-semibold text-ink-900 inline-flex items-center gap-1.5 break-words">
                    <Phone className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    <span>{receipt.emergencyName} · {receipt.emergencyMobile}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Receipt Summary */}
            <div className="rounded-xl bg-ink-50 border border-ink-100 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 text-xs text-ink-600">
                  <div className="font-bold uppercase tracking-wider text-ink-400">Payment Receipt</div>
                  <div>
                    Method: <span className="font-semibold text-ink-800">{receipt.paymentMethodLabel}</span> ·
                    Ref: <span className="font-mono font-semibold text-ink-800">{receipt.txnId}</span>
                  </div>
                  <div>
                    Registered on {new Date(receipt.createdAt).toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <div className="text-xs text-ink-400 font-semibold">Amount</div>
                  <div className="text-xl font-display font-extrabold text-ink-900">
                    {receipt.amountPaid > 0 ? `Rs. ${receipt.amountPaid.toLocaleString('en-IN')}` : 'Free'}
                  </div>
                </div>
              </div>
            </div>

            {/* Race Day Next Steps */}
            <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-2">
                What&apos;s Next?
              </h3>
              <ul className="space-y-1.5 text-xs text-teal-900 list-disc pl-4">
                <li>Carry a valid government-issued photo ID and your Registration ID (<span className="font-mono font-bold">{receipt.regId}</span>) at BIB &amp; Expo collection.</li>
                <li>Collect your timing BIB (<span className="font-mono font-bold">{receipt.bib}</span>) and official T-shirt (<span className="font-bold">Size {receipt.tshirtSize}</span>).</li>
                <li>Arrive at the venue at least 45 minutes before flag-off on race day.</li>
              </ul>
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-left print:hidden">
              <p className="text-xs text-amber-800">
                <span className="font-bold">DEV / TEST MODE:</span> Payment was simulated for testing.
                Your registration is saved and visible in My Registrations &amp; Admin Panel.
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
          <button type="button" onClick={downloadReceipt} className="btn-outline py-3 text-sm">
            <Download className="h-4 w-4" /> Download Pass
          </button>
          <button type="button" onClick={() => window.print()} className="btn-outline py-3 text-sm">
            <Printer className="h-4 w-4" /> Print Pass
          </button>
          <button type="button" onClick={() => navigate('/account')} className="btn-primary py-3 text-sm">
            My Registrations <ArrowRight className="h-4 w-4" />
          </button>
          <button type="button" onClick={onRegisterAnother} className="btn-secondary py-3 text-sm">
            <UserPlus className="h-4 w-4" /> Register Another
          </button>
        </div>
      </div>
    </div>
  );
}
