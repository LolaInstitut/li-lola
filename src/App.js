import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, RequireAuth } from "./lib/auth";
import { RequestsProvider } from "./lib/requests";
import Layout from "./components/Layout/Layout";
import Login from "./components/Login/Login";
import Signup from "./components/Signup/Signup";
import Home from "./components/Home/Home";
import Book from "./components/Book/Book";
import BookBook from "./components/BookBook/BookBook";
import Logout from "./components/Logout/Logout";
import Profile from "./components/Profile/Profile";
import AddBook from "./components/AddBook/AddBook";
import EditBook from "./components/EditBook/EditBook";
import UserBooks from "./components/UserBooks/UserBooks";
import Requests from "./components/Requests/Requests";
import Incomplete from "./components/Incomplete/Incomplete";
import RentedBooks from "./components/RentedBooks/RentedBooks";

const secured = (element) => <RequireAuth>{element}</RequireAuth>;

const App = () => (
  <AuthProvider>
    <RequestsProvider>
      <Router>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/home" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/logout" element={<Logout />} />
            <Route path="/book/:bookId" element={<Book />} />
            <Route path="/profile" element={secured(<Profile />)} />
            <Route path="/addbook" element={secured(<AddBook />)} />
            <Route path="/edit-book/:bookId" element={secured(<EditBook />)} />
            <Route path="/userbook" element={secured(<UserBooks />)} />
            <Route path="/incomplete" element={secured(<Incomplete />)} />
            <Route path="/requests" element={secured(<Requests />)} />
            <Route path="/bookbook/:bookId?" element={secured(<BookBook />)} />
            <Route path="/rented-books" element={secured(<RentedBooks />)} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Router>
    </RequestsProvider>
  </AuthProvider>
);

export default App;
