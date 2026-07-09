import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import OperatorDashboard from './pages/OperatorDashboard';
import BuyerDashboard from './pages/BuyerDashboard';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/operator" element={<OperatorDashboard />} />
        <Route path="/buyer" element={<BuyerDashboard />} />
      </Routes>
    </BrowserRouter>
  );
}
