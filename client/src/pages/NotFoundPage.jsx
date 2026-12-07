import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <div className="app">
      <h1>Page not found</h1>
      <p>
        <Link to="/books">Back to your books</Link>
      </p>
    </div>
  );
}
