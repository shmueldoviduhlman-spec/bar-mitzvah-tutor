// =============================================================================
// TutorPilot Legal, Terms & Support Configuration
// Edit this single file to update Contact Support details, Terms version, or copy.
// Bumping `version` (e.g. 'v1.0' -> 'v1.1') automatically prompts users to re-agree.
// =============================================================================
(function (root) {
  const LEGAL_CONFIG = {
    version: 'v1.0',
    effectiveDate: 'December 7, 2026',

    support: {
      email: 'shmueluhlman@gmail.com',
      phone: '',   // Optional: leave empty to stay hidden
      address: '', // Optional: leave empty to stay hidden
      hours: ''    // Optional: leave empty to stay hidden
    },

    termsByRole: {
      tutor: {
        title: 'Terms of Service — Tutor & Studio Plan',
        titleHe: 'תנאי שימוש — מורה וסטודיו',
        summary: 'Applies to private tutors, educators, and school studio owners using TutorPilot.',
        sections: [
          {
            heading: '1. Studio Subscription & 35-Day Trial',
            body: 'New Tutor accounts begin with a 35-day free trial. After the trial, the Studio Plan is $15/month. Once you have 5 or more active paying students (parents or independent students), the $15/month studio fee is automatically waived and you earn a $1/student monthly share.'
          },
          {
            heading: '2. 0%-Cut Direct Lesson Payments',
            body: 'TutorPilot charges 0% platform commission on lesson fees you collect directly from families via Zelle, Venmo, CashApp, Check, or your connected Stripe Express account. Standard Stripe processing fees apply only to card transactions.'
          },
          {
            heading: '3. AI Studio Tools & Curriculum',
            body: 'Built-in AI tools (My Agent, syllabus drafting, and lesson summaries) are provided to assist your teaching workflow. You are responsible for reviewing AI-generated lesson content, homework, and schedules before sharing them with students or parents.'
          },
          {
            heading: '4. Student Data & Access Codes',
            body: 'You agree to handle student and guardian contact details responsibly, issue single-use Student and Parent Connect Codes only to authorized recipients, and obtain appropriate parent/guardian permission before adding minor students.'
          },
          {
            heading: '5. Account Closure & Erasure',
            body: 'You may permanently close your Tutor account at any time from Settings → Danger Zone, which cancels your subscription and erases your studio data and linked family portals.'
          }
        ]
      },

      parent: {
        title: 'Terms of Service — Parent Portal',
        titleHe: 'תנאי שימוש — פורטל הורה',
        summary: 'Applies to parents and legal guardians managing student portals and billing on TutorPilot.',
        sections: [
          {
            heading: '1. Parent Portal Plan & 7-Day Trial',
            body: 'Each linked student begins with a 7-day free trial. After the trial, Parent Portal access is $5/month per active student. If a subscription is paused or cancelled, your portal and your child\'s portal remain visible in read-only mode so past lessons and notes are never lost.'
          },
          {
            heading: '2. Direct Lesson Payments',
            body: 'Lesson fees and invoices sent by your tutor are paid directly to your tutor (via Stripe, Zelle, Venmo, or other tutor-selected methods). TutorPilot does not take a cut of lesson payments and is not a party to your private tutoring agreement.'
          },
          {
            heading: '3. Consent on Behalf of Your Child',
            body: 'By creating a Parent account and linking a minor student, you confirm that you are the child\'s parent or legal guardian and consent to your child using the Student Portal under your tutor\'s supervision, including practice logs and audio recordings.'
          },
          {
            heading: '4. Device Security & Connect Codes',
            body: 'Connect Codes and Student Codes are single-use per device to protect your family\'s privacy and prevent duplicate billing. Contact your tutor whenever you need a fresh code for a new device.'
          }
        ]
      },

      adult_student: {
        title: 'Terms of Service — Independent Student',
        titleHe: 'תנאי שימוש — תלמיד עצמאי',
        summary: 'Applies to independent learners managing their own lessons, homework, and billing.',
        sections: [
          {
            heading: '1. Self-Pay Plan & 7-Day Trial',
            body: 'Independent Student accounts start with a 7-day free trial, followed by a $5/month portal subscription. If your subscription pauses or ends, your portal switches to read-only access so your completed lessons, notes, and history remain available.'
          },
          {
            heading: '2. Direct Lesson Payments',
            body: 'Tuition and lesson payments are settled directly with your tutor using the payment methods your tutor configures. TutorPilot charges 0% commission on your lesson payments.'
          },
          {
            heading: '3. Acceptable Use & Device Codes',
            body: 'Your account and Connect Codes are for your personal learning use. Additional devices require a new single-use code from your tutor. You may permanently delete your account anytime from Settings → Danger Zone.'
          }
        ]
      },

      student: {
        title: 'Student Portal Rules of Use',
        titleHe: 'כללי שימוש — פורטל תלמיד',
        summary: 'Simple guidelines for students signing in with a Student Code.',
        sections: [
          {
            heading: '1. Managed by Your Tutor & Parent',
            body: 'Your Student Portal is set up and managed by your tutor and your parent or guardian. Your lessons, homework, practice timers, and progress are shared with them so they can help you learn.'
          },
          {
            heading: '2. Keep Your Student Code Private',
            body: 'Do not share your Student Code with anyone outside your family. Each code works once per device; if you switch to another phone or computer, ask your tutor for a new code.'
          },
          {
            heading: '3. Respectful Use',
            body: 'Use the practice timer, audio tools, and self-recordings only for your assigned lessons and study goals.'
          }
        ]
      }
    },

    privacy: {
      title: 'Privacy Policy',
      titleHe: 'מדיניות פרטיות',
      sections: [
        {
          heading: '1. Information We Store',
          body: 'We store only the information needed to run your tutoring studio and portals: account details (name, email, role), class schedules, lesson outlines, continuity notes, homework logs, practice audio recordings, and billing/subscription status.'
        },
        {
          heading: '2. Third-Party Services We Use',
          body: 'TutorPilot relies on trusted infrastructure partners: Clerk for secure authentication, Stripe for subscription and card payment processing, Google Gemini for optional AI teaching assistance, and Cloudflare (D1 database & R2 media storage) to host your workspace and audio/image files.'
        },
        {
          heading: '3. Student & Minor Privacy',
          body: 'Student Portal accounts do not require passwords or personal emails and never display ads or public social feeds. Student records are accessible only to their assigned tutor and verified parents/guardians.'
        },
        {
          heading: '4. Your Rights & Account Deletion',
          body: 'Tutor, Parent, and Independent Student users can permanently delete their account at any time in Settings → Danger Zone (after verifying their identity). Deletion immediately erases your personal data, media files, and active subscriptions. For assistance, email shmueluhlman@gmail.com.'
        }
      ]
    }
  };

  if (typeof window !== 'undefined') {
    window.TUTORPILOT_LEGAL_CONFIG = LEGAL_CONFIG;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LEGAL_CONFIG;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
