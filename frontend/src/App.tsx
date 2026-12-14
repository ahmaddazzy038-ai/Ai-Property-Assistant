import React from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { PropertyDetailPage } from './pages/PropertyDetailPage';
import { AssistantPage } from './pages/AssistantPage';
import { ListPropertyPage } from './pages/ListPropertyPage';
import { AuthPage } from './pages/AuthPage';
import { UserDashboardPage } from './pages/UserDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AboutPage, ContactPage } from './pages/AboutContactPages';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/buy" element={<SearchPage defaultListingType="buy" />} />
              <Route path="/rent" element={<SearchPage defaultListingType="rent" />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/sell" element={<ListPropertyPage />} />
              <Route path="/list-property" element={<ListPropertyPage />} />
              <Route path="/edit-property/:id" element={<ListPropertyPage />} />
              <Route path="/properties/:id" element={<PropertyDetailPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/dashboard" element={<UserDashboardPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
            </Routes>
          </main>
          <Footer />

          {/* Floating AI Assistant Quick Launch */}
          <Link
            to="/assistant"
            title="Open Pakistan Property AI Assistant"
            className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full bg-brand-700 px-4 py-3 text-xs font-bold text-white shadow-xl transition hover:scale-105 hover:bg-brand-800"
          >
            <Sparkles className="h-4 w-4 text-amber-300" />
            AI Property Assistant
          </Link>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
