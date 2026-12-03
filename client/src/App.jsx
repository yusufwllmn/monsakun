import { useEffect, useState } from "react";
import axios from "axios";

export default function App() {
  const [status, setStatus] = useState("Menghubungkan...");

  useEffect(() => {
    axios
      .get(`${import.meta.env.VITE_API_URL}/health`)
      .then((res) => setStatus(res.data.app + " terhubung"))
      .catch(() => setStatus("Gagal terhubung ke API"));
  }, []);

  return <h1>{status}</h1>;
}