import { Routes, Route } from "react-router-dom";
import DashboardLayout from "./components/DashboardLayout";
import Dashboard from "./pages/Dashboard";
import PlaceholderPage from "./pages/PlaceholderPage";

export default function App() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route path="/" element={<Dashboard />} />
        <Route
          path="/journal"
          element={
            <PlaceholderPage
              title="My Journal"
              message="Your journal entries will live here soon."
            />
          }
        />
        <Route
          path="/habits"
          element={
            <PlaceholderPage
              title="Habits"
              message="Your habit tracker will live here soon."
            />
          }
        />
        <Route
          path="/settings"
          element={
            <PlaceholderPage
              title="Settings"
              message="Settings are coming in a later batch."
            />
          }
        />
      </Route>
    </Routes>
  );
}