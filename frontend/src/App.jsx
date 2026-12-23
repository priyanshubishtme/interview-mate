import Modal from './components/Modal';
import Account from './components/Account';
import { currentAccount } from './lib/account';
import React, { useState } from 'react';
import Navbar from './components/Navbar';
const ResumePage = React.lazy(() => import('./pages/ResumePage'));
const TestsPage = React.lazy(() => import('./pages/TestsPage'));
const AssessmentsPage = React.lazy(() => import('./pages/AssessmentsPage'));
const LandingPage = React.lazy(() => import('./pages/LandingPage'));
const SetupPage = React.lazy(() => import('./pages/SetupPage'));
const DeviceCheckPage = React.lazy(() => import('./pages/DeviceCheckPage'));
const InterviewRoomPage = React.lazy(() => import('./pages/InterviewRoomPage'));
const ReportPage = React.lazy(() => import('./pages/ReportPage'));
const HistoryPage = React.lazy(() => import('./pages/HistoryPage'));
const ResearchPage = React.lazy(() => import('./pages/ResearchPage'));
const QuestionsPage = React.lazy(() => import('./pages/QuestionsPage'));
const ProfilePage = React.lazy(() => import('./pages/ProfilePage'));
import { recordSessionMemory } from './lib/profile';
import { loadSetupDraft, loadReports } from './lib/storage';

function getInitialRoute() {
  if (typeof window === 'undefined') return 'landing';
  const view = new URLSearchParams(window.location.search).get('view');
  if (view === 'profile' && !currentAccount()) return 'landing';
  if (
    [
      'dashboard',
      'resume',
      'tests',
      'assessments',
      'questions',
      'research',
      'history',
      'report',
      'setup',
      'profile',
    ].includes(view)
  )
    return view;
  return 'landing';
}

export default function App() {
  const [revision, setRevision] = useState(0);
  return (
    <React.Suspense fallback={<p className="p-12 text-white">Loading studio…</p>}>
      <Studio
        key={revision}
        signedIn={revision > 0}
        onAccountChange={() => setRevision((v) => v + 1)}
      />
    </React.Suspense>
  );
}
function Studio({ signedIn, onAccountChange }) {
  const [route, setRoute] = useState(
    signedIn && getInitialRoute() !== 'tests' ? 'profile' : getInitialRoute,
  );
  const [login, setLogin] = useState(false);
  const [section, setSection] = useState(() => new URLSearchParams(location.search).get('page'));
  const [status, setStatus] = useState('ready');
  const [interviewMeta, setInterviewMeta] = useState(null);
  const [recordingMode, setRecordingMode] = useState('screen');
  const [recordingQuality, setRecordingQuality] = useState('standard');
  const [liveMediaStream, setLiveMediaStream] = useState(null);
  const [justFinished, setJustFinished] = useState(false);
  const [savedWithVideo, setSavedWithVideo] = useState(false);

  const [setupData, setSetupData] = useState(
    () =>
      loadSetupDraft() || {
        config: {
          role: 'Full-Stack Engineer',
          job_description: '',
          length_minutes: 10,
          difficulty: 'mid',
          focus: 'balanced',
          persona: 'female',
          voice: 'en-US-AriaNeural',
          resume_only: true,
        },
        resume: {
          filename: null,
          raw_text: '',
          char_count: 0,
          skills: [],
          projects: [],
          experience_lines: [],
        },
      },
  );
  const [activeReport, setActiveReport] = useState(() => loadReports()[0] || null);

  React.useEffect(() => {
    if (signedIn && getInitialRoute() !== 'tests') history.replaceState(null, '', '?view=profile');
  }, [signedIn]);
  React.useEffect(() => {
    const restore = () => {
      // A live room owns its media stream until the candidate exits.
      if (route === 'interview') {
        history.pushState(null, '', '?view=setup');
        window.dispatchEvent(new Event('room-exit-request'));
        return;
      }
      setLogin(false);
      setJustFinished(false);
      setSection(new URLSearchParams(location.search).get('page'));
      window.scrollTo({ top: 0, behavior: 'instant' });
      setRoute(getInitialRoute());
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [route]);

  const navigate = (nextRoute, sectionId = null, topic = '') => {
    if (nextRoute !== 'interview' && nextRoute !== 'check' && liveMediaStream) {
      liveMediaStream.getTracks().forEach((t) => t.stop());
      setLiveMediaStream(null);
    }
    if (route === 'interview' && nextRoute !== 'interview' && document.fullscreenElement)
      document.exitFullscreen?.().catch(() => {});
    if (nextRoute === 'signup' || (nextRoute === 'profile' && !currentAccount())) {
      setLogin(nextRoute);
      return;
    }
    if (nextRoute !== 'interview' && nextRoute !== 'check') {
      const url = new URL(location.pathname, location.origin);
      if (nextRoute !== 'landing') url.searchParams.set('view', nextRoute);
      if (sectionId) url.searchParams.set('page', sectionId);
      if (nextRoute === 'tests' && topic) url.searchParams.set('topic', topic);
      if (url.href !== location.href) history.pushState({ studio: true }, '', url);
    }
    setSection(sectionId);
    setRoute(nextRoute);
    if (nextRoute !== 'interview') setInterviewMeta(null);
    if (nextRoute !== 'report') setJustFinished(false);
    if (sectionId !== 'showcase') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      {login && (
        <Modal label="Account" onClose={() => setLogin(false)}>
          <Account initialCreate={login === 'signup'} onChange={onAccountChange} />
        </Modal>
      )}
      {!['landing', 'interview', 'check', 'setup'].includes(route) && (
        <header className="relative z-40 border-b border-white/10 bg-[#0c0b11] print:hidden">
          <nav
            aria-label="Workspace navigation"
            className="mx-auto max-w-6xl flex items-center gap-4 px-5 py-4"
          >
            <button
              className="rounded-lg px-3 py-2 bg-white/10 text-sm"
              onClick={() => navigate(route === 'dashboard' ? 'landing' : 'dashboard')}
            >
              ← {route === 'dashboard' ? 'Home' : 'Dashboard'}
            </button>
            <span className="font-semibold hidden sm:block">
              Rehearse <span className="text-[#e1f534]">Lift</span>
            </span>
            <button className="ml-auto text-sm text-white/70" onClick={() => navigate('profile')}>
              {currentAccount() ? 'Profile' : 'Sign in'}
            </button>
          </nav>
        </header>
      )}
      {route === 'dashboard' && (
        <main className="qt-page py-10">
          <div className="mx-auto max-w-6xl space-y-8">
            <header>
              <p className="qt-caption text-[#cba6e8]">YOUR WORKSPACE</p>
              <h1 className="qt-display mt-2">Your preparation dashboard</h1>
              <p className="qt-body mt-3">Choose where you would like to begin.</p>
            </header>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ['Start interview', 'Practise aloud and receive a report.', 'setup'],
                ['Resume & ATS', 'Review your resume against a role.', 'resume'],
                ['Question prep', 'Prepare questions for your next interview.', 'questions'],
                ['Timed tests', 'Practise aptitude, DSA and coding.', 'tests'],
                ['Assessments', 'Build a test and review candidates.', 'assessments'],
                ['Report', 'Review answers and next steps.', 'report'],
                ['History', 'Revisit recordings and progress.', 'history'],
                ['Roadmap', 'Choose your practice topics.', 'resume', 'roadmap'],
                ['Research & settings', 'Read guidance and manage providers.', 'research'],
              ].map(([title, description, destination, page]) => (
                <button
                  key={title}
                  onClick={() => navigate(destination, page)}
                  className="qt-panel p-6 text-left hover:border-[#cba6e8]"
                >
                  <span className="text-[#cba6e8] float-right">↗</span>
                  <h2 className="text-lg font-semibold">{title}</h2>
                  <p className="qt-body mt-2">{description}</p>
                </button>
              ))}
            </div>
          </div>
        </main>
      )}
      {route === 'resume' && (
        <ResumePage section={section} report={activeReport} onNavigate={navigate} />
      )}
      {route === 'tests' && <TestsPage key={section} section={section} onNavigate={navigate} />}
      {route === 'assessments' && (
        <AssessmentsPage section={section} onPage={(page) => navigate('assessments', page)} />
      )}
      {route === 'landing' && (
        <Navbar route={route} onNavigate={navigate} status={status} interviewMeta={null} />
      )}

      {route === 'landing' && (
        <LandingPage section={section} onNavigate={navigate} onStatusChange={setStatus} />
      )}

      {route === 'setup' && (
        <SetupPage
          section={section}
          initialState={setupData}
          onNavigate={navigate}
          onStatusChange={setStatus}
          onComplete={(data) => {
            setSetupData(data);
            navigate('check');
          }}
        />
      )}

      {route === 'check' && (
        <DeviceCheckPage
          setupData={setupData}
          onStatusChange={setStatus}
          onBack={() => navigate('setup', 'resume')}
          onStartRoom={(mode, stream, quality) => {
            setRecordingMode(mode || 'screen');
            setRecordingQuality(quality || 'standard');
            setLiveMediaStream(stream || null);
            navigate('interview');
          }}
        />
      )}

      {route === 'interview' && (
        <InterviewRoomPage
          setupData={setupData}
          initialStream={liveMediaStream}
          recordingMode={recordingMode}
          recordingQuality={recordingQuality}
          onStatusChange={setStatus}
          onMetaChange={setInterviewMeta}
          onExit={() => navigate('setup')}
          onFinished={(report, hasVideo) => {
            liveMediaStream?.getTracks().forEach((track) => track.stop());
            setLiveMediaStream(null);
            recordSessionMemory(report);
            setActiveReport(report);
            setSavedWithVideo(Boolean(hasVideo));
            setJustFinished(true);
            navigate('report');
          }}
        />
      )}

      {route === 'report' && (
        <ReportPage
          onPlan={() => navigate('resume', 'roadmap')}
          section={section}
          onPage={(name) => navigate('report', name)}
          activeReport={activeReport}
          justFinished={justFinished}
          savedWithVideo={savedWithVideo}
          onDismissPopup={() => setJustFinished(false)}
          onSelectReport={(r) => {
            setJustFinished(false);
            setActiveReport(r);
          }}
          onOpenHistory={() => navigate('history')}
          onPracticeAgain={() => navigate('setup')}
          onStatusChange={setStatus}
        />
      )}

      {route === 'history' && (
        <HistoryPage
          section={section}
          onPage={(name) => navigate('history', name)}
          onOpenReport={(r) => {
            setJustFinished(false);
            setActiveReport(r);
            navigate('report');
          }}
          onStartNew={() => navigate('setup')}
          onStatusChange={setStatus}
        />
      )}

      {route === 'research' && (
        <ResearchPage initialSection={section} onNavigate={navigate} onStatusChange={setStatus} />
      )}

      {route === 'profile' && (
        <ProfilePage
          onAccountChange={onAccountChange}
          onNavigate={navigate}
          onOpenReport={(r) => {
            setJustFinished(false);
            setActiveReport(r);
            navigate('report');
          }}
          onStatusChange={setStatus}
        />
      )}

      {route === 'questions' && (
        <QuestionsPage
          onNavigate={navigate}
          section={section}
          onPage={(name) => navigate('questions', name)}
          onStartMock={() => navigate('setup')}
          onStatusChange={setStatus}
        />
      )}
    </div>
  );
}
