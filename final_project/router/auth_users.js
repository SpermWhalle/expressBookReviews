const express = require('express');
const jwt = require('jsonwebtoken');
let books = require("./booksdb.js");
const regd_users = express.Router();

// Secret used to sign and verify the JWT (shared with index.js)
const JWT_SECRET = "access";

let users = [];

// Returns true when the username can be used: not empty and not registered yet
const isValid = (username) => {
  return typeof username === "string"
    && username.trim() !== ""
    && !users.some(user => user.username === username);
};

// Returns true when the username and password match a registered user
const authenticatedUser = (username, password) => {
  return users.some(user => user.username === username && user.password === password);
};

//only registered users can login
regd_users.post("/login", (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ message: "Username and password are required." });
  }

  if (!authenticatedUser(username, password)) {
    return res.status(401).json({ message: "Invalid login. Check username and password." });
  }

  // Create a JWT and keep it in the user's session
  const accessToken = jwt.sign({ username: username }, JWT_SECRET, { expiresIn: 60 * 60 });
  req.session.authorization = { accessToken, username };

  return res.status(200).json({ message: "Customer successfully logged in" });
});

// Add or modify a book review
regd_users.put("/auth/review/:isbn", (req, res) => {
  const isbn = req.params.isbn;
  const review = req.query.review || (req.body && req.body.review);
  const username = req.user.username;

  if (!books[isbn]) {
    return res.status(404).json({ message: `Book with ISBN ${isbn} not found.` });
  }
  if (!review) {
    return res.status(400).json({ message: "Please provide a review text, for example ?review=Great%20book" });
  }

  // One review per user: a second review from the same user replaces the first
  const alreadyReviewed = books[isbn].reviews[username] !== undefined;
  books[isbn].reviews[username] = review;

  return res.status(200).json({
    message: `The review for the book with ISBN ${isbn} has been ${alreadyReviewed ? "updated" : "added"}.`,
    reviews: books[isbn].reviews
  });
});

// Delete the logged in user's review of a book
regd_users.delete("/auth/review/:isbn", (req, res) => {
  const isbn = req.params.isbn;
  const username = req.user.username;

  if (!books[isbn]) {
    return res.status(404).json({ message: `Book with ISBN ${isbn} not found.` });
  }
  if (books[isbn].reviews[username] === undefined) {
    return res.status(404).json({ message: `No review by ${username} found for ISBN ${isbn}.` });
  }

  delete books[isbn].reviews[username];

  return res.status(200).json({
    message: `Review for the ISBN ${isbn} posted by the user ${username} deleted.`
  });
});

module.exports.authenticated = regd_users;
module.exports.isValid = isValid;
module.exports.users = users;
module.exports.JWT_SECRET = JWT_SECRET;
