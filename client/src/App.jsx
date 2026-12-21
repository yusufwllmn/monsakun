import { useEffect, useState } from "react";
import LoginView from "./components/LoginView";
import StudentHome from "./components/StudentHome";
import TeacherHome from "./components/TeacherHome";
import TeacherEditor from "./components/TeacherEditor";
import GamePlay from "./components/GamePlay";
import {
  getHealth,
  getMe,
  isTeacherLoggedIn,
  logout,
  loadSession,
  clearSession,
} from "./lib/monsakunApi";

export default function App() {
  // State pengguna aktif (guru/siswa), pengecekan sesi awal, dan navigasi halaman
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeSession, setActiveSession] = useState(null);
  const [isEditingGuru, setIsEditingGuru] = useState(false);
  const [editingPackageId, setEditingPackageId] = useState(null);

  useEffect(() => {
    // Memanaskan serverless backend Vercel saat aplikasi pertama kali dibuka
    getHealth().catch(() => {});

    // Pulihkan sesi guru jika token masih tersimpan dan valid
    if (isTeacherLoggedIn()) {
      getMe()
        .then((res) => {
          setUser({
            role: "guru",
            id: res.teacher.id,
            nama: res.teacher.name,
            email: res.teacher.email,
          });
        })
        .catch(() => {
          // Bersihkan token jika sesi guru sudah kedaluwarsa/tidak valid
          logout();
        })
        .finally(() => setCheckingAuth(false));
      return;
    }

    // Pulihkan sesi bermain siswa jika halaman di-refresh di tab yang sama
    const saved = loadSession();
    if (saved?.session_id && saved?.session_token) {
      setUser({
        role: "siswa",
        nama: saved.student_name,
        classLabel: saved.class_label || "",
      });
      setActiveSession({
        packageId: saved.package_id,
        grade: saved.grade_level,
        level: saved.stage_level,
        judul: saved.package_title || "Paket Soal",
      });
    }

    setCheckingAuth(false);
  }, []);

  // Logout guru sekaligus mereset state editor dan pengguna
  const handleLogoutTeacher = () => {
    logout();
    setEditingPackageId(null);
    setIsEditingGuru(false);
    setActiveSession(null);
    setUser(null);
  };

  // Logout siswa sekaligus menghapus sesi bermain lokal
  const handleLogoutStudent = () => {
    clearSession();
    setActiveSession(null);
    setUser(null);
  };

  // Tampilan loading sementara saat memvalidasi sesi awal
  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white font-extrabold text-lg">
        Memuat MONSAKUN...
      </div>
    );
  }

  // Jika belum ada pengguna masuk, tampilkan halaman pilih peran & login
  if (!user) {
    return (
      <LoginView
        onLoginStudent={({ nama, classLabel }) =>
          setUser({ role: "siswa", nama, classLabel })
        }
        onLoginTeacher={(teacher) =>
          setUser({
            role: "guru",
            id: teacher.id,
            nama: teacher.name,
            email: teacher.email,
          })
        }
      />
    );
  }

  // Jika siswa sedang memiliki sesi permainan aktif, tampilkan halaman bermain
  if (activeSession) {
    return (
      <GamePlay
        sessionMeta={activeSession}
        studentName={user.nama}
        onExit={() => setActiveSession(null)}
      />
    );
  }

  // Navigasi khusus peran guru: editor paket soal atau beranda daftar paket
  if (user.role === "guru") {
    if (isEditingGuru) {
      return (
        <TeacherEditor
          teacherName={user.nama}
          packageId={editingPackageId}
          onSaved={() => {
            setEditingPackageId(null);
            setIsEditingGuru(false);
          }}
          onCancel={() => {
            setEditingPackageId(null);
            setIsEditingGuru(false);
          }}
          onAuthError={handleLogoutTeacher}
        />
      );
    }

    return (
      <TeacherHome
        teacherName={user.nama}
        onCreateNew={() => {
          setEditingPackageId(null);
          setIsEditingGuru(true);
        }}
        onEditPaket={(pkg) => {
          setEditingPackageId(pkg.package_id);
          setIsEditingGuru(true);
        }}
        onLogout={handleLogoutTeacher}
      />
    );
  }

  // Tampilan default untuk peran siswa: beranda pemilihan paket soal
  return (
    <StudentHome
      studentName={user.nama}
      classLabel={user.classLabel}
      onStartSession={(sessionMeta) => setActiveSession(sessionMeta)}
      onLogout={handleLogoutStudent}
    />
  );
}