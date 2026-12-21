import React, { useState } from 'react';
import Navbar from './components/Navbar';
import LandingPage from './pages/LandingPage';
import SetupPage from './pages/SetupPage';
import DeviceCheckPage from './pages/DeviceCheckPage';
import InterviewRoomPage from './pages/InterviewRoomPage';
import ReportPage from './pages/ReportPage';
import { loadSetupDraft } from './lib/storage';

export default function App() {
  const [route, setRoute] = useState('landing');
  const [status, setStatus] = useState('ready');
  const [interviewMeta, setInterviewMeta] = useState(null);
  const [setupData, setSetupData] = useState(
    () =>
      loadSetupDraft() || {
        config: { role: 'Frontend Developer', job_description: '', length_minutes: 10, difficulty: 'mid' },
        resume: { filename: null, raw_text: '', char_count: 0, skills: [], projects: [], experience_lines: [] },
      },
  );
  const [activeReport, setActiveReport] = useState(null);

  const navigate = (nextRoute) => {
    setRoute(nextRoute);
    if (nextRoute !== 'interview') setInterviewMeta(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <Navbar
        route={route}
        onNavigate={navigate}
        status={status}
        interviewMeta={route === 'interview' ? interviewMeta : null}
      />

      {route === 'landing' && (
        <LandingPage onNavigate={navigate} onStatusChange={setStatus} />
      )}

      {route === 'setup' && (
        <SetupPage
          initialState={setupData}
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
          onBack={() => navigate('setup')}
          onStartRoom={() => navigate('interview')}
        />
      )}

      {route === 'interview' && (
        <InterviewRoomPage
          setupData={setupData}
          onStatusChange={setStatus}
          onMetaChange={setInterviewMeta}
          onExit={() => navigate('setup')}
          onFinished={(report) => {
            setActiveReport(report);
            navigate('report');
          }}
        />
      )}

      {route === 'report' && (
        <ReportPage
          activeReport={activeReport}
          onSelectReport={(r) => setActiveReport(r)}
          onPracticeAgain={() => navigate('setup')}
          onStatusChange={setStatus}
        />
      )}
    </div>
  );
}
