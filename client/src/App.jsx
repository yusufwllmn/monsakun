import { useState } from "react";
import LoginView from "./components/LoginView";
import StudentHome from "./components/StudentHome";
import TeacherHome from "./components/TeacherHome";
import TeacherEditor from "./components/TeacherEditor";
import GamePlay from "./components/GamePlay";
import { mockPaketGuru, mockLeaderboard } from "./data/mockData";

export default function App() {
  const [user, setUser] = useState(null);
  const [paketGuru, setPaketGuru] = useState(mockPaketGuru);
  const [activeSession, setActiveSession] = useState(null);
  const [isEditingGuru, setIsEditingGuru] = useState(false);
  const [editingPaket, setEditingPaket] = useState(null);

  const handleSavePaket = (paketTersimpan) => {
    setPaketGuru((prev) => {
      const exists = prev.some((p) => p.id === paketTersimpan.id);
      if (exists) {
        return prev.map((p) =>
          p.id === paketTersimpan.id ? paketTersimpan : p
        );
      }
      return [paketTersimpan, ...prev];
    });
    setEditingPaket(null);
    setIsEditingGuru(false);
  };

  if (!user) {
    return (
      <LoginView
        onLoginStudent={(nama) => setUser({ role: "siswa", nama })}
        onLoginTeacher={(guru) => setUser({ role: "guru", nama: guru.nama })}
      />
    );
  }

  if (activeSession) {
    return (
      <GamePlay
        sessionData={activeSession}
        studentName={user.nama}
        onExit={() => setActiveSession(null)}
      />
    );
  }

  if (user.role === "guru") {
    if (isEditingGuru) {
      return (
        <TeacherEditor
          teacherName={user.nama}
          initialPaket={editingPaket}
          onSavePaket={handleSavePaket}
          onCancel={() => {
            setEditingPaket(null);
            setIsEditingGuru(false);
          }}
        />
      );
    }

    return (
      <TeacherHome
        teacherName={user.nama}
        paketGuru={paketGuru}
        leaderboard={mockLeaderboard}
        onCreateNew={() => {
          setEditingPaket(null);
          setIsEditingGuru(true);
        }}
        onEditPaket={(paket) => {
          setEditingPaket(paket);
          setIsEditingGuru(true);
        }}
        onLogout={() => {
          setEditingPaket(null);
          setIsEditingGuru(false);
          setActiveSession(null);
          setUser(null);
        }}
      />
    );
  }

  return (
    <StudentHome
      studentName={user.nama}
      paketGuru={paketGuru}
      onStartSession={(sessionPayload) => setActiveSession(sessionPayload)}
      onStartLocalPaket={(paket) =>
        setActiveSession({
          mode: "local",
          ...paket,
        })
      }
      onLogout={() => {
        setActiveSession(null);
        setUser(null);
      }}
    />
  );
}