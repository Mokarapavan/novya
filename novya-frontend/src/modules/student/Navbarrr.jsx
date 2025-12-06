// src/modules/student/Navbarrr.jsx
import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FaUserCircle,
  FaChevronDown,
  FaGlobe,
  FaSignOutAlt,
  FaCalendarAlt,
  FaBell,
  FaBars,
  FaCoins,
  FaFire,
  FaMicrophone,
} from 'react-icons/fa';
import { useTranslation } from 'react-i18next';
import { useScreenTime } from './ScreenTime';
import { useNotifications } from './useNotifications';
import './Navbarrr.css';
import novyaLogo from '../home/assets/NOVYA LOGO.png';
import RewardPoints from './RewardPoints';
import { updateStreak, getTrophyTitle } from './streaksUtil';
import Notifications from './Notificattions';
import { BarChart } from 'lucide-react';
import { useQuiz } from './QuizContext';

/* =========================================================
   VOICE HELPERS – SUBJECT / CLASS / CURRICULUM
   ========================================================= */

// Map slug word to display subject name
const subjectSlugToName = (slug = '') => {
  const s = slug.toLowerCase();
  if (s === 'math' || s === 'maths') return 'Maths';
  if (s === 'science') return 'Science';
  if (s === 'english') return 'English';
  if (s === 'history') return 'History';
  if (s === 'civics') return 'Civics';
  if (s === 'geography') return 'Geography';
  if (s === 'computer') return 'Computer';
  if (s === 'economics' || s === 'economy') return 'Economics';
  return null;
};

// Detect subject from spoken text
const detectSubjectFromCommand = (command) => {
  const text = command.toLowerCase();
  if (text.includes('maths') || text.includes('math')) {
    return { slug: 'maths', label: 'Maths' };
  }
  if (text.includes('science')) {
    return { slug: 'science', label: 'Science' };
  }
  if (text.includes('english')) {
    return { slug: 'english', label: 'English' };
  }
  if (text.includes('history')) {
    return { slug: 'history', label: 'History' };
  }
  if (text.includes('civics')) {
    return { slug: 'civics', label: 'Civics' };
  }
  if (text.includes('geography')) {
    return { slug: 'geography', label: 'Geography' };
  }
  if (text.includes('computer')) {
    return { slug: 'computer', label: 'Computer' };
  }
  if (text.includes('economics') || text.includes('economy')) {
    return { slug: 'economics', label: 'Economics' };
  }
  return null;
};

// Get syllabus data pushed from Learn.jsx
const getCurriculumData = () => {
  if (typeof window === 'undefined') {
    return { allChapters: {}, subtopics: {} };
  }
  return {
    allChapters: window.__allChapters || {},
    subtopics: window.__subtopics || {},
  };
};

// "chapter 4" → 4
const parseChapterNumber = (command) => {
  const text = command.toLowerCase();
  const match = text.match(/chapter\s*(\d+)/);
  if (match) {
    const num = parseInt(match[1], 10);
    if (!isNaN(num)) return num;
  }
  return null;
};

// Find chapter details from allChapters
const findChapterMeta = (classId, subjectName, chapterNumber, command) => {
  const { allChapters } = getCurriculumData();
  const chapters = allChapters[classId]?.[subjectName] || [];

  // 1) exact number match
  if (chapterNumber != null) {
    const byNumber = chapters.find((ch) => ch.number === chapterNumber);
    if (byNumber) return byNumber;
  }

  // 2) fuzzy title match (optional)
  const text = command.toLowerCase();
  let bestMatch = null;
  let bestScore = 0;

  chapters.forEach((ch) => {
    const title = (ch.title || '').toLowerCase();
    const titleWords = title.replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean);
    let score = 0;
    titleWords.forEach((w) => {
      if (w.length > 3 && text.includes(w)) score += 1;
    });
    if (score > bestScore) {
      bestScore = score;
      bestMatch = ch;
    }
  });

  if (bestScore > 0) return bestMatch;
  return null;
};

// Try to guess which subtopic user said (e.g. "grouping data")
const findSubtopicFromCommand = (classId, subjectName, chapterNumber, command) => {
  const { subtopics } = getCurriculumData();
  const list = subtopics[classId]?.[subjectName]?.[chapterNumber] || [];
  if (!list.length) return { list: [], match: null };

  const text = command.toLowerCase();
  let matched = null;

  for (const st of list) {
    const clean = st.toLowerCase().replace(/[^a-z0-9\s]/g, '');
    const words = clean.split(/\s+/).filter(Boolean);

    const someMatch = words.some((w) => w.length > 3 && text.includes(w));
    if (someMatch) {
      matched = st;
      break;
    }
  }

  return { list, match: matched };
};

// Route for class page
const getClassRoute = (id) => {
  if (id === '7') return '/learn';
  if (id === '8') return '/learn/class8';
  if (id === '9') return '/learn/class9';
  if (id === '10') return '/learn/class10';
  return '/learn';
};

/* =========================================================
   NAVBAR COMPONENT
   ========================================================= */

const Navbar = ({ isFullScreen }) => {
  const [scrolled, setScrolled] = useState(false);
  const [activeLink, setActiveLink] = useState('');
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [classDropdownOpen, setClassDropdownOpen] = useState(false);
  const [practiceDropdownOpen, setPracticeDropdownOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [showNavbar, setShowNavbar] = useState(true);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [mobileDropdowns, setMobileDropdowns] = useState({
    learn: false,
    practice: false,
  });
  const [mobileLangDropdownOpen, setMobileLangDropdownOpen] = useState(false);
  const [avatar, setAvatar] = useState(null);
  const [name, setName] = useState('');
  const [streak, setStreak] = useState(0);
  const [streakTitle, setStreakTitle] = useState('');
  const [streakDropdownOpen, setStreakDropdownOpen] = useState(false);

  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  // 🎙 voice
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  const voicesRef = useRef([]);

  const location = useLocation();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { stopGlobalSession } = useScreenTime();
  const { unreadCount } = useNotifications();
  const { badges } = useQuiz();

  const languages = [
    { code: 'en', label: 'English' },
    { code: 'te', label: 'తెలుగు' },
    { code: 'hi', label: 'हिन्दी' },
    { code: 'kn', label: 'ಕನ್ನಡ' },
    { code: 'ta', label: 'தமிழ்' },
    { code: 'ml', label: 'മലയാളം' },
  ];

  // ========= GENERAL HELPERS =========
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setActiveLink(location.pathname);
    setAvatarOpen(false);
    setClassDropdownOpen(false);
    setPracticeDropdownOpen(false);
    setLangDropdownOpen(false);
    setStreakDropdownOpen(false);
    setMobileMenuOpen(false);

    if (isFullScreen) {
      setShowNavbar(false);
      return;
    }
    const hideNavbarRoutes = ['/mock-test', '/quick-practice'];
    const shouldHideNavbar = hideNavbarRoutes.some((route) =>
      location.pathname.includes(route)
    );
    setShowNavbar(!shouldHideNavbar);
  }, [location.pathname, isFullScreen]);

  useEffect(() => {
    const userRole = localStorage.getItem('userRole');
    let storedData = null;
    if (userRole === 'student') {
      storedData = localStorage.getItem('studentData');
    } else if (userRole === 'parent') {
      storedData = localStorage.getItem('parentData');
    }
    if (storedData) {
      const parsed = JSON.parse(storedData);
      setAvatar(parsed.avatar || null);
      setName(`${parsed.firstName || ''} ${parsed.lastName || ''}`);
    }
  }, []);

  useEffect(() => {
    const streakData = updateStreak();
    setStreak(streakData.streak);
    setStreakTitle(getTrophyTitle(streakData.streak));
  }, []);

  const handleLanguageChange = (code) => {
    i18n.changeLanguage(code);
    setLangDropdownOpen(false);
    setMobileLangDropdownOpen(false);
  };

  const handleLogout = () => {
    stopGlobalSession();
    const rewardPointsValue = localStorage.getItem('rewardPoints');
    const rewardsHistoryValue = localStorage.getItem('rewardsHistory');
    const streakData = localStorage.getItem('learningStreak');
    localStorage.clear();
    if (rewardPointsValue) {
      localStorage.setItem('rewardPoints', rewardPointsValue);
    }
    if (rewardsHistoryValue) {
      localStorage.setItem('rewardsHistory', rewardsHistoryValue);
    }
    if (streakData) {
      localStorage.setItem('learningStreak', streakData);
    }
    navigate('/');
  };

  const navLinks = [
    { path: '/student/dashboard', name: t('home', 'Home') },
    {
      path: '/learn',
      name: t('class_room', 'Class Room'),
      hasDropdown: true,
      dropdownItems: [
        { path: '/learn', name: t('class_7', 'Class 7') },
        { path: '/learn/class8', name: t('class_8', 'Class 8') },
        { path: '/learn/class9', name: t('class_9', 'Class 9') },
        { path: '/learn/class10', name: t('class_10', 'Class 10') },
      ],
    },
    {
      path: '/practice',
      name: t('practice', 'Practice'),
      hasDropdown: true,
      dropdownItems: [
        { path: '/quick-practice', name: t('quick_practice', 'Quick Practice') },
        { path: '/mock-test', name: t('mock_test', 'Mock Test') },
        { path: '/spin-wheel', name: t('spin_wheel', 'Spin Wheel') },
        { path: '/typing-master', name: t('typing_master', 'Typing Master') },
      ],
    },
    { path: '/career', name: t('career', 'Career') },
    { path: '/study-room', name: t('studyRoom', 'Study Room') },
  ];

  // ========= VOICE: preload & choose female / "Siri-like" =========
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    const loadVoices = () => {
      const vs = window.speechSynthesis.getVoices();
      if (vs && vs.length) {
        voicesRef.current = vs;
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  const speak = (text) => {
  if (typeof window === 'undefined') return;
  if (!('speechSynthesis' in window)) return;

  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);

    // Indian English, slightly slower & lower pitch for a male tone
    u.lang = 'en-IN';
    u.rate = 0.95;
    u.pitch = 0.9;

    const voices =
      voicesRef.current.length > 0
        ? voicesRef.current
        : window.speechSynthesis.getVoices();

    // Prefer male / deep voices
    const preferredMaleNames = [
      'male',
      'man',
      'boy',
      'baritone',
      'george',
      'david',
      'mark',
      'rahul',
      'ravi',
      'english india',
    ];

    let chosen =
      voices.find((v) =>
        preferredMaleNames.some((kw) =>
          v.name.toLowerCase().includes(kw)
        )
      ) ||
      voices.find(
        (v) =>
          v.name.toLowerCase().includes('english') &&
          v.name.toLowerCase().includes('india')
      ) ||
      voices[0];

    if (chosen) {
      u.voice = chosen;
    }

    window.speechSynthesis.speak(u);
  } catch (e) {
    console.error('TTS error', e);
  }
};


  // ========= CURRENT CLASS / SUBJECT FROM URL =========
  const getCurrentClassId = () => {
    const path = location.pathname;
    if (path.startsWith('/learn/class10') || path.startsWith('/lesson/class10')) return '10';
    if (path.startsWith('/learn/class9') || path.startsWith('/lesson/class9')) return '9';
    if (path.startsWith('/learn/class8') || path.startsWith('/lesson/class8')) return '8';
    if (path.startsWith('/learn') || path.startsWith('/lesson/class7')) return '7';

    const m = path.match(/\/lesson\/class(\d+)\//);
    if (m) return m[1];

    return '7';
  };

  const getCurrentSubjectSlug = () => {
    const path = location.pathname;
    const m = path.match(/\/lesson\/class\d+\/([^/]+)/);
    if (m) return m[1].toLowerCase();

    const params = new URLSearchParams(location.search);
    const subj = params.get('subject');
    if (subj) return subj.toLowerCase();

    return 'maths';
  };

  // ========= VOICE: COMMAND HANDLING =========
  const handleVoiceCommand = (rawCommand) => {
    if (!rawCommand) return;
    const command = rawCommand.toLowerCase().trim();
    console.log('🎤 voice:', command);

    const go = (path, speechText, expandChapter = null) => {
      navigate(path);
      if (speechText) speak(speechText);
      if (expandChapter) {
        // Store chapter to expand for Learn component
        localStorage.setItem('voiceExpandChapter', expandChapter.toString());
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };

    const { allChapters, subtopics } = getCurriculumData();

    // Parse "open english class 8 chapter 3" pattern
    const openPattern = /open\s+(\w+)\s+class\s+(\d+)\s+chapter\s+(\d+)/;
    const openMatch = command.match(openPattern);

    if (openMatch) {
      const [, subjectSlug, classId, chapterNum] = openMatch;
      const subjectName = subjectSlugToName(subjectSlug) || subjectSlug.charAt(0).toUpperCase() + subjectSlug.slice(1);
      const chapterNumber = parseInt(chapterNum);

      const chapterMeta = findChapterMeta(classId, subjectName, chapterNumber, command) || {
        number: chapterNumber,
        title: `Chapter ${chapterNumber}`,
      };

      const { list: subtopicList } = findSubtopicFromCommand(
        classId,
        subjectName,
        chapterMeta.number,
        command
      );

      const baseRoute = getClassRoute(classId);
      const fullUrl = `${baseRoute}?subject=${subjectSlug}`;

      let speechText = `Opening Class ${classId} ${subjectName}, Chapter ${chapterMeta.number}: ${chapterMeta.title}.`;
      if (subtopicList && subtopicList.length) {
        speechText += ` Subtopics are: ${subtopicList.join(', ')}.`;
      }

      go(fullUrl, speechText, chapterNumber);
      return;
    }

    const classMatch = command.match(/class\s*(7|8|9|10)/);
    const explicitClassId = classMatch ? classMatch[1] : null;
    const classId = explicitClassId || getCurrentClassId() || '7';

    const subjectInfo = detectSubjectFromCommand(command);
    const subjectSlug = subjectInfo?.slug || getCurrentSubjectSlug() || 'maths';
    const subjectName =
      subjectSlugToName(subjectSlug) ||
      subjectSlug.charAt(0).toUpperCase() + subjectSlug.slice(1);

    const classSegment = `class${classId}`;

    // 1) Chapter number if present
    const chapterNumber = parseChapterNumber(command);

    // ================= SUBJECT + CLASS + CHAPTER =================
    if (chapterNumber) {
      const chapterMeta =
        findChapterMeta(classId, subjectName, chapterNumber, command) || {
          number: chapterNumber,
          title: `Chapter ${chapterNumber}`,
        };

      const { list: subtopicList, match: matchedSubtopic } = findSubtopicFromCommand(
        classId,
        subjectName,
        chapterMeta.number,
        command
      );

      const baseUrl = `/lesson/${classSegment}/${encodeURIComponent(
        subjectName
      )}/${chapterMeta.number}`;

      if (matchedSubtopic) {
        const url =
          baseUrl +
          `?chapterTitle=${encodeURIComponent(
            chapterMeta.title
          )}&subtopic=${encodeURIComponent(matchedSubtopic)}`;
        const speechText = `Opening Class ${classId} ${subjectName}, Chapter ${chapterMeta.number}: ${chapterMeta.title}, subtopic ${matchedSubtopic}.`;
        go(url, speechText);
        return;
      } else {
        let url = baseUrl + `?chapterTitle=${encodeURIComponent(chapterMeta.title)}`;
        let speechText = `Opening Class ${classId} ${subjectName}, Chapter ${chapterMeta.number}: ${chapterMeta.title}.`;

        if (subtopicList && subtopicList.length) {
          const names = subtopicList.join(', ');
          speechText += ` Subtopics are: ${names}.`;
        }
        go(url, speechText);
        return;
      }
    }

    // ================= SUBJECT + CLASS (NO CHAPTER) =================
    if (subjectInfo) {
      const chapters = allChapters[classId]?.[subjectName] || [];
      if (chapters.length) {
        let speechText = `Class ${classId} ${subjectName} chapters are: `;
        chapters.forEach((ch) => {
          speechText += `Chapter ${ch.number}: ${ch.title}.`;
          const subs = subtopics[classId]?.[subjectName]?.[ch.number] || [];
          if (subs.length) {
            speechText += ` Subtopics: ${subs.join(', ')}.`;
          }
          speechText += ' ';
        });
        // speak first, then navigate to correct Learn page
        speak(speechText);
        const base = getClassRoute(classId);
        const full = `${base}?subject=${subjectInfo.slug}`;
        navigate(full);
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop();
          } catch {}
        }
        return;
      } else {
        // fallback: just open page
        const base = getClassRoute(classId);
        const full = `${base}?subject=${subjectInfo.slug}`;
        go(full, `Opening Class ${classId} ${subjectInfo.label}.`);
        return;
      }
    }

    // ================= ONLY CLASS =================
    if (command.includes('class 7') || command.includes('class seven')) {
      go('/learn', 'Opening Class 7.');
      return;
    }
    if (command.includes('class 8') || command.includes('class eight')) {
      go('/learn/class8', 'Opening Class 8.');
      return;
    }
    if (command.includes('class 9') || command.includes('class nine')) {
      go('/learn/class9', 'Opening Class 9.');
      return;
    }
    if (command.includes('class 10') || command.includes('class ten')) {
      go('/learn/class10', 'Opening Class 10.');
      return;
    }

    // ================= OTHER PAGES =================
    if (command.includes('quick practice')) {
      go('/quick-practice', 'Opening Quick Practice.');
      return;
    }
    if (command.includes('mock test')) {
      go('/mock-test', 'Opening Mock Test.');
      return;
    }
    if (command.includes('typing master')) {
      go('/typing-master', 'Opening Typing Master.');
      return;
    }
    if (command.includes('practice')) {
      go('/practice', 'Opening Practice page.');
      return;
    }
    if (command.includes('career')) {
      go('/career', 'Opening Career page.');
      return;
    }
    if (command.includes('study room')) {
      go('/study-room', 'Opening Study Room.');
      return;
    }
    if (command.includes('dashboard') || command.includes('home')) {
      go('/student/dashboard', 'Opening your dashboard.');
      return;
    }

    speak("Sorry, I didn't understand that.");
  };

  // ========= VOICE: recognition init / toggle =========
  const startVoiceListening = () => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      speak('Voice recognition is not supported in this browser.');
      return;
    }
    try {
      recognition.abort();
      recognition.start();
    } catch (e) {
      console.error('speech start error', e);
    }
  };

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      console.warn('SpeechRecognition not available');
      return;
    }
    const recognition = new SR();
    recognition.lang = 'en-IN';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      handleVoiceCommand(transcript);
    };

    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.abort();
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ========= UI =========
  if (!showNavbar) return null;

  const fireColor =
    streak >= 30 ? '#FFD700' : streak >= 15 ? '#FF6B35' : streak >= 7 ? '#FFA726' : '#FF5722';

  return (
    <motion.nav
      className={`navbar ${scrolled ? 'navbar-scrolled' : ''}`}
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.6 }}
    >
      <div className="navbar-container">
        {/* LEFT: logo + menu */}
        <div className="navbar-left">
          <button
            className="mobile-toggle-btn"
            onClick={() => setMobileMenuOpen(true)}
          >
            <FaBars size={16} color="#333" />
          </button>
          <Link to="/student/dashboard" className="logo-container">
            <img src={novyaLogo} alt="NOVYA Logo" style={{ height: '35px' }} />
            <motion.span
              className="logo-text"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2, duration: 0.5 }}
            >
              NOVYA
            </motion.span>
          </Link>
        </div>

        {/* CENTER: nav links */}
        <div className="navbar-center">
          <ul className="desktop-nav-links">
            {navLinks.map((link) => (
              <li
                key={link.path}
                style={{ position: 'relative' }}
                onMouseEnter={() => {
                  if (link.path === '/learn') setClassDropdownOpen(true);
                  if (link.path === '/practice') setPracticeDropdownOpen(true);
                }}
                onMouseLeave={() => {
                  if (link.path === '/learn') setClassDropdownOpen(false);
                  if (link.path === '/practice') setPracticeDropdownOpen(false);
                }}
              >
                {link.hasDropdown ? (
                  <div style={{ position: 'relative' }}>
                    <span
                      className={`nav-link ${
                        activeLink === link.path ||
                        (link.hasDropdown &&
                          (activeLink === link.path ||
                            activeLink.startsWith(link.path + '/')))
                          ? 'nav-link-active'
                          : ''
                      }`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        cursor: 'pointer',
                      }}
                      onClick={(e) => e.preventDefault()}
                    >
                      {link.name}
                      <FaChevronDown size={10} />
                    </span>
                    <AnimatePresence>
                      {(link.path === '/learn'
                        ? classDropdownOpen
                        : practiceDropdownOpen) && (
                        <motion.div
                          className="nav-dropdown"
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                        >
                          <ul
                            style={{
                              margin: 0,
                              padding: 0,
                              listStyle: 'none',
                            }}
                          >
                            {link.dropdownItems.map((item) => (
                              <li key={item.path}>
                                <Link
                                  to={item.path}
                                  className={`dropdown-link ${
                                    activeLink === item.path
                                      ? 'dropdown-link-active'
                                      : ''
                                  }`}
                                >
                                  {item.name}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ) : (
                  <Link
                    to={link.path}
                    className={`nav-link ${
                      activeLink === link.path ? 'nav-link-active' : ''
                    }`}
                  >
                    {link.name}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* RIGHT: icons */}
        <div className="navbar-right">
          {/* Voice button */}
          <button
            className={`nav-icon-btn voice-button ${
              isListening ? 'listening' : ''
            }`}
            onClick={startVoiceListening}
            title="Voice assistant"
          >
            <FaMicrophone size={14} />
          </button>

          {/* Calendar */}
          <button className="nav-icon-btn">
            <FaCalendarAlt size={14} />
          </button>

          {/* Notifications */}
          <div className="icon-wrapper">
            <button
              className="nav-icon-btn notification-button"
              onClick={() => setNotificationsOpen((p) => !p)}
            >
              <FaBell size={14} />
              {unreadCount > 0 && <span className="badge">{unreadCount}</span>}
            </button>
            <AnimatePresence>
              {notificationsOpen && (
                <Notifications
                  isMobile={false}
                  onClose={() => setNotificationsOpen(false)}
                />
              )}
            </AnimatePresence>
          </div>

          {/* Language */}
          <div
            className="language-wrapper"
            onMouseEnter={() => setLangDropdownOpen(true)}
            onMouseLeave={() => setLangDropdownOpen(false)}
          >
            <button className="nav-icon-btn language-button">
              <FaGlobe size={12} />
              <span>{i18n.language.toUpperCase()}</span>
              <FaChevronDown size={8} />
            </button>
            <AnimatePresence>
              {langDropdownOpen && (
                <motion.div
                  className="nav-dropdown language-dropdown"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                >
                  {languages.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => handleLanguageChange(lang.code)}
                      style={{
                        width: '100%',
                        border: 'none',
                        background:
                          i18n.language === lang.code ? '#f0f7ff' : 'transparent',
                        padding: '8px 12px',
                        textAlign: 'left',
                        cursor: 'pointer',
                        fontSize: '14px',
                      }}
                    >
                      {lang.label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Reward Points */}
          <RewardPoints isMobile={isMobile} />

          {/* Streak */}
          <div className="streak-wrapper">
            <button
              className="nav-icon-btn streak-button"
              onClick={() => setStreakDropdownOpen((p) => !p)}
            >
              <FaFire size={16} color={fireColor} />
              <span>{streak}</span>
            </button>
            <AnimatePresence>
              {streakDropdownOpen && (
                <motion.div
                  className="nav-dropdown streak-dropdown"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                >
                  <div style={{ padding: '12px' }}>
                    <div style={{ fontWeight: 600 }}>
                      {t('day_streak', { count: streak })}
                    </div>
                    <div>{t(streakTitle)}</div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Avatar */}
          <div
            className="avatar-wrapper"
            onMouseEnter={() => setAvatarOpen(true)}
            onMouseLeave={() => setAvatarOpen(false)}
          >
            <div className="avatar-container">
              {avatar ? (
                <img
                  src={avatar}
                  alt="User Avatar"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <FaUserCircle size={36} color="#4B5563" />
              )}
            </div>
            <AnimatePresence>
              {avatarOpen && (
                <motion.div
                  className="nav-dropdown avatar-dropdown"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                >
                  <div
                    style={{
                      padding: '10px 16px',
                      borderBottom: '1px solid #f0f0f0',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontSize: '14px',
                      }}
                    >
                      <FaCoins size={14} color="#FFA500" />
                      <span>
                        {t('reward_points')}:{' '}
                        {parseInt(
                          localStorage.getItem('rewardPoints') || '0',
                          10
                        ).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => navigate('/user-details')}
                    style={{
                      width: '100%',
                      border: 'none',
                      background: 'transparent',
                      padding: '8px 16px',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <FaUserCircle size={14} /> {t('view_profile')}
                  </button>
                  <button
                    onClick={() => navigate('/daily-summary')}
                    style={{
                      width: '100%',
                      border: 'none',
                      background: 'transparent',
                      padding: '8px 16px',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <BarChart size={14} /> {t('daily_summary')}
                  </button>
                  <button
                    onClick={handleLogout}
                    style={{
                      width: '100%',
                      border: 'none',
                      background: 'transparent',
                      padding: '8px 16px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      color: '#dc2626',
                    }}
                  >
                    <FaSignOutAlt size={14} /> {t('logout')}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            className="mobile-menu-content"
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
          >
            <div
              style={{
                padding: '12px 16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span className="logo-text">NOVYA</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                style={{ border: 'none', background: 'transparent' }}
              >
                ✕
              </button>
            </div>
            <div style={{ padding: '8px 16px' }}>
              {navLinks.map((link) => (
                <div key={link.path} style={{ marginBottom: '6px' }}>
                  {link.hasDropdown ? (
                    <>
                      <button
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          borderRadius: '6px',
                          border: 'none',
                          textAlign: 'left',
                        }}
                        onClick={() =>
                          setMobileDropdowns((prev) => ({
                            ...prev,
                            [link.path === '/learn' ? 'learn' : 'practice']:
                              !prev[
                                link.path === '/learn' ? 'learn' : 'practice'
                              ],
                          }))
                        }
                      >
                        {link.name}
                      </button>
                      <AnimatePresence>
                        {mobileDropdowns[
                          link.path === '/learn' ? 'learn' : 'practice'
                        ] && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                          >
                            {link.dropdownItems.map((item) => (
                              <Link
                                key={item.path}
                                to={item.path}
                                onClick={() => setMobileMenuOpen(false)}
                                style={{
                                  display: 'block',
                                  padding: '6px 16px',
                                  textDecoration: 'none',
                                }}
                              >
                                {item.name}
                              </Link>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </>
                  ) : (
                    <Link
                      to={link.path}
                      onClick={() => setMobileMenuOpen(false)}
                      style={{
                        display: 'block',
                        padding: '8px 10px',
                        borderRadius: '6px',
                        textDecoration: 'none',
                      }}
                    >
                      {link.name}
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
};

export default Navbar;
