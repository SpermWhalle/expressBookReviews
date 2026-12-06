const express = require('express');
const axios = require('axios');
let books = require("./booksdb.js");
let isValid = require("./auth_users.js").isValid;
let users = require("./auth_users.js").users;
const public_users = express.Router();

// Send a JSON response with 4 spaces of indentation
const send = (res, status, data) => {
  return res.status(status).type('json').send(JSON.stringify(data, null, 4));
};

/* ---------- Promises that read the book data ---------- */

// Resolves with all the books
const getAllBooks = () => new Promise((resolve) => resolve(books));

// Resolves with the book that has the given ISBN, rejects when there is none
const getBookByISBN = (isbn) => new Promise((resolve, reject) => {
  if (books[isbn]) {
    resolve({ isbn, ...books[isbn] });
  } else {
    reject({ status: 404, message: `Book with ISBN ${isbn} not found.` });
  }
});

// Resolves with the books whose author or title matches (ignoring upper/lower case)
const findBooksBy = (field, value) => new Promise((resolve, reject) => {
  const matches = Object.keys(books)
    .filter(isbn => books[isbn][field].toLowerCase() === value.trim().toLowerCase())
    .map(isbn => ({ isbn, ...books[isbn] }));

  if (matches.length > 0) {
    resolve(matches);
  } else {
    reject({ status: 404, message: `No books found with ${field} "${value}".` });
  }
});

/* ---------- Public routes ---------- */

public_users.post("/register", (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ message: "Username and password are required." });
  }
  if (!isValid(username)) {
    return res.status(404).json({ message: "User already exists!" });
  }

  users.push({ username, password });
  return res.status(200).json({ message: "User successfully registered. Now you can login" });
});

// Get the book list available in the shop
public_users.get('/', function (req, res) {
  getAllBooks()
    .then(allBooks => send(res, 200, allBooks))
    .catch(() => send(res, 500, { message: "Error retrieving the list of books." }));
});

// Get book details based on ISBN
public_users.get('/isbn/:isbn', function (req, res) {
  getBookByISBN(req.params.isbn)
    .then(book => send(res, 200, book))
    .catch(err => send(res, err.status || 500, { message: err.message }));
});

// Get book details based on author
public_users.get('/author/:author', function (req, res) {
  findBooksBy("author", req.params.author)
    .then(found => send(res, 200, { booksbyauthor: found }))
    .catch(err => send(res, err.status || 500, { message: err.message }));
});

// Get all books based on title
public_users.get('/title/:title', function (req, res) {
  findBooksBy("title", req.params.title)
    .then(found => send(res, 200, { booksbytitle: found }))
    .catch(err => send(res, err.status || 500, { message: err.message }));
});

//  Get book review
public_users.get('/review/:isbn', function (req, res) {
  const isbn = req.params.isbn;

  if (!books[isbn]) {
    return send(res, 404, { message: `Book with ISBN ${isbn} not found.` });
  }
  if (Object.keys(books[isbn].reviews).length === 0) {
    return send(res, 200, { message: "No reviews found for this book." });
  }
  return send(res, 200, books[isbn].reviews);
});

/* ---------- Axios with async/await ----------
   These routes call the public routes above over HTTP with Axios and pass the answer on.
   They show how a client gets all books, or books by ISBN, author and title. */

const baseUrl = (req) => `${req.protocol}://${req.get('host')}`;

const getWithAxios = async (req, res, path) => {
  try {
    const response = await axios.get(baseUrl(req) + path);
    return send(res, 200, response.data);
  } catch (error) {
    if (error.response) {
      return send(res, error.response.status, error.response.data);
    }
    return send(res, 500, { message: "Request failed: " + error.message });
  }
};

// Get all the books using async/await with Axios
public_users.get('/async/books', async (req, res) => {
  return getWithAxios(req, res, "/");
});

// Get book details based on ISBN using async/await with Axios
public_users.get('/async/isbn/:isbn', async (req, res) => {
  return getWithAxios(req, res, `/isbn/${encodeURIComponent(req.params.isbn)}`);
});

// Get book details based on author using async/await with Axios
public_users.get('/async/author/:author', async (req, res) => {
  return getWithAxios(req, res, `/author/${encodeURIComponent(req.params.author)}`);
});

// Get book details based on title using async/await with Axios
public_users.get('/async/title/:title', async (req, res) => {
  return getWithAxios(req, res, `/title/${encodeURIComponent(req.params.title)}`);
});

module.exports.general = public_users;
