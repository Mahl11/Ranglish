import React, { useState, useEffect, Suspense, lazy } from "react";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import BottomNav from "./components/BottomNav";
import VocabLookup from "./components/VocabLookup";
import QuickVocabDrawer from "./components/QuickVocabDrawer";
import SettingsModal from "./components/SettingsModal";
import AuthModal from "./components/AuthModal";
import AccountProfileModal from "./components/AccountProfileModal";
import PointerEffects from "./components/PointerEffects";
import { useAuth } from "./context/AuthContext";
import { getVocabHistory } from "./services/storage";
import {
  getPracticeProgress,
  getEffectiveStreak,
  getClearedCount,
  getPrepCompletedCount,
} from "./services/practiceStorage";

const HistoryList = lazy(() => import("./components/HistoryList"));
const PracticeHub = lazy(() => import("./components/practice/PracticeHub"));
const SpeakingHub = lazy(() => import("./components/practice/SpeakingHub"));
const ChatPractice = lazy(() => import("./components/ChatPractice"));
const AdminDashboard = lazy(() => import("./components/AdminDashboard"));

function TabLoadingFallback() {
  return (
    <div className="theme-bg-card border theme-border rounded-3xl p-8 theme-card-shadow flex items-center justify-center gap-3 max-w-md mx-auto my-8">
      <div className="w-5 h-5 rounded-full border-2 border-[#5842f5] border-t-transparent animate-spin" />
      <span className="text-sm font-bold theme-text-muted">Memuat halaman...</span>
    </div>
  );
}

export default function App() {
  const { isAdmin, isRecoveryMode } = useAuth();
  const [activeTab, setActiveTab] = useState("vocab");
  const [historyCount, setHistoryCount] = useState(() => getVocabHistory().length);
  const [streakCount, setStreakCount] = useState(() =>
    getEffectiveStreak(getPracticeProgress())
  );
  const [practiceClearedCount, setPracticeClearedCount] = useState(() =>
    getClearedCount(getPracticeProgress())
  );
  const [prepDoneCount, setPrepDoneCount] = useState(() =>
    getPrepCompletedCount(getPracticeProgress())
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  useEffect(() => {
    if (activeTab === "admin" && !isAdmin) {
      setActiveTab("vocab");
    }
  }, [activeTab, isAdmin]);

  useEffect(() => {
    if (isRecoveryMode) {
      setIsAuthModalOpen(true);
    }
  }, [isRecoveryMode]);

  const refreshHistoryCount = () => {
    const history = getVocabHistory();
    setHistoryCount(history.length);
  };

  const refreshPracticeStats = () => {
    const progress = getPracticeProgress();
    setStreakCount(getEffectiveStreak(progress));
    setPracticeClearedCount(getClearedCount(progress));
    setPrepDoneCount(getPrepCompletedCount(progress));
  };

  useEffect(() => {
    const handleUpdate = () => {
      refreshHistoryCount();
    };

    const handlePracticeUpdate = () => {
      refreshPracticeStats();
    };

    window.addEventListener("ranglish_history_changed", handleUpdate);
    window.addEventListener("ranglish_practice_changed", handlePracticeUpdate);
    const handleSwitchTab = (e) => {
      if (e.detail?.tab) {
        setActiveTab(e.detail.tab);
      }
    };
    window.addEventListener("ranglish_switch_tab", handleSwitchTab);

    return () => {
      window.removeEventListener("ranglish_history_changed", handleUpdate);
      window.removeEventListener("ranglish_practice_changed", handlePracticeUpdate);
      window.removeEventListener("ranglish_switch_tab", handleSwitchTab);
    };
  }, []);

  const handleSelectVocabFromHistory = (item) => {
    if (!item) return;
    const targetWord = item.teks_asli || item.word || item.focusPhrase || "";
    try {
      localStorage.setItem(
        "ranglish_last_search",
        JSON.stringify({
          inputText: targetWord,
          searchedWord: targetWord,
          result: item,
        })
      );
    } catch (e) {
      console.error("Error saving selected vocab to last search:", e);
    }
    setActiveTab("vocab");
    window.dispatchEvent(
      new CustomEvent("ranglish_select_vocab", {
        detail: { item, targetWord },
      })
    );
  };

  return (
    <div className="min-h-screen theme-bg-app theme-text-main flex flex-col lg:grid lg:grid-cols-[240px_1fr] antialiased transition-colors">
      {/* Desktop Sidebar (visible on lg+ screens) */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        historyCount={historyCount}
        streakCount={streakCount}
        practiceClearedCount={practiceClearedCount}
        prepDoneCount={prepDoneCount}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenProfile={() => setIsProfileModalOpen(true)}
      />

      {/* Mobile Top Header (visible only on mobile) */}
      <Header
        streakCount={streakCount}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        onSelectTab={setActiveTab}
      />

      {/* Main Content Area */}
      <main
        className={`flex-1 w-full overflow-y-auto ${
          activeTab === "chat"
            ? "px-3 sm:px-5 lg:px-6 py-4 lg:py-5 pb-20 lg:pb-6 max-w-[1920px]"
            : activeTab === "latihan"
            ? "max-w-[1260px] mx-auto px-4 py-6 sm:px-8 lg:px-10 lg:py-8 pb-36 lg:pb-24"
            : "max-w-[1140px] mx-auto px-4 py-6 sm:px-8 lg:px-12 lg:py-8 pb-36 lg:pb-32"
        }`}
      >
        <div key={activeTab} className="animate-page-enter">
          {activeTab === "vocab" && (
            <VocabLookup
              onHistoryUpdated={refreshHistoryCount}
              onNavigateTab={setActiveTab}
            />
          )}

          <Suspense fallback={<TabLoadingFallback />}>
            {activeTab === "riwayat" && (
              <HistoryList
                onHistoryChanged={refreshHistoryCount}
                onSelectVocab={handleSelectVocabFromHistory}
              />
            )}

            {activeTab === "latihan" && <PracticeHub />}

            {activeTab === "speaking" && <SpeakingHub />}

            {activeTab === "chat" && <ChatPractice />}

            {activeTab === "admin" && isAdmin && <AdminDashboard />}
          </Suspense>
        </div>
      </main>

      {/* Floating Quick Vocab & Kak Maya Companion Dock */}
      <QuickVocabDrawer
        activeTab={activeTab}
        onHistoryUpdated={refreshHistoryCount}
        onOpenFullVocab={handleSelectVocabFromHistory}
        onNavigateTab={setActiveTab}
      />

      {/* Mobile Bottom Navigation (visible only on mobile) */}
      <BottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        historyCount={historyCount}
      />

      {/* Settings Modal, Auth Modal & Optional Pointer Effects Module */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />
      <AccountProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        onNavigateTab={setActiveTab}
      />
      <PointerEffects />
    </div>
  );
}
