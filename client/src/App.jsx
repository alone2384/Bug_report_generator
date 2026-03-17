import { Routes, Route } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import BugForm from "./components/BugForm";
import BugList from "./components/BugList";
import BugDetail from "./components/BugDetail";
import Navbar from "./components/Navbar";

function App() {
  return (
    <div className="app-wrapper">
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      <Navbar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<BugList />} />
          <Route path="/new" element={<BugForm />} />
          <Route path="/bug/:id/edit" element={<BugForm />} />
          <Route path="/bug/:id" element={<BugDetail />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
