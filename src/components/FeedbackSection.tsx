import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ObserverPosition } from '../types';
import { formatNautical } from '../utils/astronomy';
import { 
  MessageSquarePlus, 
  Send, 
  LogIn, 
  CheckCircle2, 
  HelpCircle, 
  Lightbulb, 
  GitPullRequest, 
  Compass, 
  MessageCircle,
  AlertCircle
} from 'lucide-react';

interface FeedbackSectionProps {
  user: User | null;
  userEmail: string | null;
  onLogin: () => void;
  observer: ObserverPosition;
}

type FeedbackCategory = 'question' | 'feature' | 'accuracy' | 'contribution' | 'general';

const CATEGORIES: { id: FeedbackCategory; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'question', label: 'Question', icon: HelpCircle },
  { id: 'feature', label: 'Feature Suggestion', icon: Lightbulb },
  { id: 'accuracy', label: 'Math & Nav Advice', icon: Compass },
  { id: 'contribution', label: 'Pull Request / Contribution', icon: GitPullRequest },
  { id: 'general', label: 'General Feedback', icon: MessageCircle },
];

export const FeedbackSection: React.FC<FeedbackSectionProps> = ({
  user,
  userEmail,
  onLogin,
  observer
}) => {
  const [category, setCategory] = useState<FeedbackCategory>('feature');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!subject.trim() || !message.trim()) {
      setError('Please provide both a subject and a message.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const feedbackData: any = {
        userId: user.uid,
        userEmail: user.email || userEmail || 'Anonymous User',
        userName: user.displayName || 'Mariner User',
        userPhoto: user.photoURL || '',
        category,
        subject: subject.trim().substring(0, 100),
        message: message.trim().substring(0, 2000),
        status: 'new',
        createdAt: serverTimestamp()
      };

      if (includeContext) {
        feedbackData.observerContext = {
          lat: observer.lat,
          lon: observer.lon,
          formattedLat: formatNautical(observer.lat, true),
          formattedLon: formatNautical(observer.lon, false),
          date: observer.date,
          time: observer.time,
          timezone: observer.timezone
        };
      }

      await addDoc(collection(db, 'feedback'), feedbackData);

      setSubmitSuccess(true);
      setSubject('');
      setMessage('');
      setTimeout(() => {
        setSubmitSuccess(false);
      }, 6000);
    } catch (err: any) {
      console.error('Error submitting feedback:', err);
      setError(err?.message || 'Failed to transmit feedback. Please try again.');
      try {
        handleFirestoreError(err, OperationType.WRITE, 'feedback');
      } catch (fErr) {
        // Logged via handleFirestoreError
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="instrument-panel p-5 sm:p-6 flex flex-col gap-5 shadow-none">
      
      {/* HEADER BANNER */}
      <div className="flex items-start gap-3 pb-4 border-b border-[var(--line)]">
        <div className="p-2.5 bg-[var(--brass)]/10 rounded-lg text-[var(--brass)] shrink-0">
          <MessageSquarePlus className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-serif font-bold text-base sm:text-lg text-[var(--ink)]">
            Feedback, Questions & Contributions
          </h3>
          <p className="text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed mt-1">
            Feedback and contributions are always welcome! Whether you have a question, a feature suggestion, advice on calculations, or want to submit a pull request, feel free to reach out.
          </p>
        </div>
      </div>

      {/* AUTH CHECK */}
      {!user ? (
        <div className="bg-[var(--surface-muted)] border border-[var(--line)] rounded-lg p-5 text-center flex flex-col items-center justify-center gap-3">
          <p className="text-xs sm:text-sm text-[var(--ink-soft)] max-w-md">
            Please sign in with your Google account to submit feedback, questions, or pull request ideas directly.
          </p>
          <button
            onClick={onLogin}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--brass)] text-[var(--bg-dark)] text-xs font-semibold rounded-lg hover:opacity-90 transition-opacity cursor-pointer shadow-sm"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign in with Google</span>
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} aria-busy={isSubmitting} className="flex flex-col gap-4 text-xs">
          
          {/* LOGGED IN USER PILL */}
          <div className="flex items-center justify-between p-2.5 bg-[var(--surface-muted)] border border-[var(--line)] rounded-lg text-[11px] font-mono">
            <div className="flex items-center gap-2">
              {user.photoURL ? (
                <img src={user.photoURL} alt={user.displayName || 'User'} className="w-5 h-5 rounded-full border border-[var(--brass)]" />
              ) : (
                <div className="w-5 h-5 rounded-full bg-[var(--brass)] text-[var(--bg-dark)] flex items-center justify-center font-bold text-[10px]">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <span className="text-[var(--ink)] font-medium">
                {user.displayName || user.email}
              </span>
            </div>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
              Authenticated
            </span>
          </div>

          {/* SUCCESS MESSAGE */}
          {submitSuccess && (
            <div role="status" aria-live="polite" className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-emerald-700 dark:text-emerald-300 flex items-center gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Thank you! Your message has been transmitted and logged for review.</span>
            </div>
          )}

          {/* ERROR MESSAGE */}
          {error && (
            <div role="alert" className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-600 dark:text-red-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* CATEGORY SELECTOR */}
          <div>
            <label className="block font-mono uppercase tracking-wider text-[10px] text-[var(--ink-soft)] mb-2 font-semibold">
              Select Category
            </label>
            <div role="group" aria-label="Feedback category" className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const isSelected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)} aria-pressed={isSelected}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--brass)] text-[var(--bg-dark)] border-[var(--brass)] font-semibold shadow-xs'
                        : 'bg-[var(--paper-dim)] text-[var(--ink-soft)] border-[var(--line)] hover:border-[var(--brass)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SUBJECT INPUT */}
          <div>
            <label htmlFor="feedback-subject" className="block font-mono uppercase tracking-wider text-[10px] text-[var(--ink-soft)] mb-1 font-semibold">
              Subject / Topic
            </label>
            <input
              id="feedback-subject"
              type="text"
              required
              maxLength={100}
              placeholder="e.g., Question about Sight Reduction math or feature request"
              value={subject}
              onChange={(e) => { setSubject(e.target.value); if (error) setError(null); }}
              className="w-full text-xs font-mono p-2.5 border border-[var(--line)] rounded-lg bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
            />
          </div>

          {/* MESSAGE TEXTAREA */}
          <div>
            <label htmlFor="feedback-message" className="block font-mono uppercase tracking-wider text-[10px] text-[var(--ink-soft)] mb-1 font-semibold">
              Message / Details
            </label>
            <textarea
              id="feedback-message"
              required
              rows={4}
              maxLength={2000}
              placeholder="Write your feedback, question, or advice here..."
              value={message}
              onChange={(e) => { setMessage(e.target.value); if (error) setError(null); }}
              className="w-full text-xs font-mono p-2.5 border border-[var(--line)] rounded-lg bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none resize-y min-h-[90px]"
            />
            <div className="flex justify-end text-[10px] text-[var(--ink-soft)] font-mono mt-0.5">
              {message.length} / 2000
            </div>
          </div>

          {/* ATTACH OBSERVER CONTEXT CHECKBOX */}
          <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-soft)] font-mono cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeContext}
              onChange={(e) => setIncludeContext(e.target.checked)}
              className="rounded border-[var(--line)] text-[var(--brass)] focus:ring-[var(--brass)]"
            />
            <span>
              Attach current position context ({formatNautical(observer.lat, true)}, {formatNautical(observer.lon, false)})
            </span>
          </label>

          {/* SUBMIT BUTTON */}
          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isSubmitting || !subject.trim() || !message.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--brass)] text-[var(--bg-dark)] font-semibold rounded-lg hover:opacity-90 disabled:opacity-50 transition-all cursor-pointer shadow-sm text-xs font-mono"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Transmitting...' : 'Submit Feedback'}</span>
            </button>
          </div>

        </form>
      )}

    </div>
  );
};
