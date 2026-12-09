import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ObserverPosition } from '../types';
import { formatNautical } from '../utils/astronomy';
import { 
  MessageSquarePlus, 
  Send, 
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

      {user ? (
        <form onSubmit={handleSubmit} aria-busy={isSubmitting} className="flex flex-col gap-4 text-xs">
          
          {/* LOGGED IN USER PILL */}
          <div className="flex items-center justify-between p-2.5 bg-[var(--surface-muted)] border border-[var(--line)] rounded-lg text-[11px] font-mono">
            <div className="flex items-center gap-2">
              {user.photoURL ? (
                <img src={user.photoURL} alt={user.displayName || 'User'} className="w-5 h-5 rounded-full border border-[var(--brass)]" />
              ) : (
        <div className="bg-[var(--surface-muted)] border border-[var(--line)] rounded-lg p-5 text-center text-xs text-[var(--ink-soft)]">
          Direct feedback submission requires an existing authenticated session. You can report issues through the
          <a className="ml-1 underline underline-offset-2 hover:text-[var(--brass)]" href="https://github.com/alfredpanakkal/Helm-Almanac/issues" target="_blank" rel="noreferrer">Helm Almanac issue tracker</a>.
        </div>
      )}

    </div>
  );
};
