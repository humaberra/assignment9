import { useEffect, useState } from 'react';
import {
  getBooks,
  createBook,
  replaceBook,
  updateBook,
  deleteBook,
  getStats,
} from '../api/books.js';
import { getAuthors, createAuthor, updateAuthor, deleteAuthor } from '../api/authors.js';
import { useAuth } from '../AuthContext.jsx';
import { PAGE_SIZE } from '../constants.js';
import BookFilters from '../components/BookFilters.jsx';
import BookList from '../components/BookList.jsx';
import BookForm from '../components/BookForm.jsx';
import StatsPanel from '../components/StatsPanel.jsx';
import AuthorManager from '../components/AuthorManager.jsx';
import Pagination from '../components/Pagination.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import UserBar from '../components/UserBar.jsx';

const INITIAL_FILTERS = { q: '', genre: '', author: '', read: '', sort: '', order: 'asc' };

export default function BooksPage() {
  const { user } = useAuth();
  // Only mirrors the server's rule (PATCH/DELETE authors = admin only)
  const isAdmin = user.role === 'admin';

  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [reloadKey, setReloadKey] = useState(0);
  const [editingBook, setEditingBook] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState(null);

  const [authors, setAuthors] = useState([]);
  const [authorsKey, setAuthorsKey] = useState(0);
  const [authorBusyId, setAuthorBusyId] = useState(null);
  const [authorError, setAuthorError] = useState(null);

  // Called after every successful change: reloads the list AND the statistics
  const refresh = () => setReloadKey((key) => key + 1);

  // A new filter always starts again from page 1
  function handleFiltersChange(newFilters) {
    setFilters(newFilters);
    setPage(1);
  }

  // List: every filter, page change (or refresh) requests a NEW page from the server.
  // The cleanup aborts the previous request, so a stale response never wins.
  useEffect(() => {
    const controller = new AbortController();

    async function loadBooks() {
      setLoading(true);
      setError(null);
      try {
        const data = await getBooks({ ...filters, page, limit: PAGE_SIZE }, controller.signal);
        // The page became empty (e.g. its last book was deleted): go back one page
        if (data.books.length === 0 && page > 1) {
          setPage((p) => p - 1);
          return;
        }
        setBooks(data.books);
        setTotal(data.total);
      } catch (err) {
        if (err.name === 'AbortError') {
          return; // cancelled on purpose: not a real error
        }
        setError(err.message);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadBooks();
    return () => controller.abort();
  }, [filters, page, reloadKey]);

  // Statistics: loaded at start and refreshed after every successful change
  useEffect(() => {
    const controller = new AbortController();

    async function loadStats() {
      try {
        const data = await getStats(controller.signal);
        setStats(data);
        setStatsError(null);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setStatsError(err.message);
        }
      }
    }

    loadStats();
    return () => controller.abort();
  }, [reloadKey]);

  // Authors: loaded at start and after an author is added or deleted
  useEffect(() => {
    const controller = new AbortController();

    async function loadAuthors() {
      try {
        setAuthors(await getAuthors(controller.signal));
      } catch (err) {
        if (err.name !== 'AbortError') {
          setAuthorError(err);
        }
      }
    }

    loadAuthors();
    return () => controller.abort();
  }, [authorsKey]);

  // The screen changes only AFTER the server confirms (no optimistic updates).
  // Errors are re-thrown to the form, which shows the server's message and details.
  async function handleSubmitForm(data) {
    if (editingBook) {
      const updated = await replaceBook(editingBook.id, data); // PUT
      setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setEditingBook(null);
    } else {
      await createBook(data); // POST; the page is then reloaded from the server
    }
    refresh();
  }

  // Shared wrapper for row actions: disables that row, shows server errors
  async function runAction(bookId, action) {
    setBusyId(bookId);
    setActionError(null);
    try {
      await action();
      refresh();
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  }

  function replaceInList(updated) {
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  }

  function handleToggleRead(book) {
    // Marking as unread must also clear the rating (rating needs read = true)
    const changes = book.read ? { read: false, rating: null } : { read: true };
    runAction(book.id, async () => {
      replaceInList(await updateBook(book.id, changes)); // PATCH
    });
  }

  function handleRate(book, rating) {
    runAction(book.id, async () => {
      replaceInList(await updateBook(book.id, { rating })); // PATCH
    });
  }

  function handleDelete(book) {
    if (!window.confirm(`Delete "${book.title}"?`)) {
      return;
    }
    runAction(book.id, async () => {
      await deleteBook(book.id); // DELETE (204)
      setBooks((prev) => prev.filter((b) => b.id !== book.id));
      if (editingBook?.id === book.id) {
        setEditingBook(null);
      }
      // It was the last book of this page: do not stay on an empty page
      if (books.length === 1 && page > 1) {
        setPage((p) => p - 1);
      }
    });
  }

  // Throws on failure so the author form can show the server's message
  async function handleAddAuthor(data) {
    await createAuthor(data);
    setAuthorsKey((key) => key + 1);
  }

  // Throws on failure so the edit form can show the server's message
  // (for example the 403 if a non-admin request is sent anyway)
  async function handleUpdateAuthor(author, changes) {
    setAuthorError(null);
    await updateAuthor(author.id, changes);
    setAuthorsKey((key) => key + 1);
    refresh(); // the book list shows author names
  }

  async function handleDeleteAuthor(author) {
    if (!window.confirm(`Delete author "${author.name}"?`)) {
      return;
    }
    setAuthorBusyId(author.id);
    setAuthorError(null);
    try {
      await deleteAuthor(author.id); // 409 if the author still has books
      setAuthorsKey((key) => key + 1);
      if (filters.author === author.id) {
        handleFiltersChange({ ...filters, author: '' });
      }
    } catch (err) {
      setAuthorError(err);
    } finally {
      setAuthorBusyId(null);
    }
  }

  return (
    <div className="app">
      <UserBar />
      <h1>My Reading List</h1>
      <div className="layout">
        <main>
          <BookForm
            key={editingBook ? editingBook.id : 'new'}
            book={editingBook}
            authors={authors}
            onSubmit={handleSubmitForm}
            onCancel={() => setEditingBook(null)}
          />
          <BookFilters filters={filters} authors={authors} onChange={handleFiltersChange} />
          <ErrorMessage error={actionError} />
          <BookList
            books={books}
            loading={loading}
            error={error}
            onEdit={setEditingBook}
            onToggleRead={handleToggleRead}
            onRate={handleRate}
            onDelete={handleDelete}
            busyId={busyId}
          />
          <Pagination
            page={page}
            total={total}
            pageSize={PAGE_SIZE}
            onChange={setPage}
            disabled={loading}
          />
        </main>
        <aside>
          <StatsPanel stats={stats} error={statsError} />
          <AuthorManager
            authors={authors}
            canManage={isAdmin}
            onAdd={handleAddAuthor}
            onUpdate={handleUpdateAuthor}
            onDelete={handleDeleteAuthor}
            busyId={authorBusyId}
            error={authorError}
          />
        </aside>
      </div>
    </div>
  );
}