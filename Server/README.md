# To-Do List REST API

Express 5 and Mongoose API with MongoDB persistence for creating and managing tasks.

## Requirements

- Node.js compatible with the versions required by the dependencies in `package.json`
- MongoDB running locally, or a MongoDB Atlas connection string

## Configure and run

1. From this `Server` directory, install dependencies with `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `MONGO_URL` in `.env` to your MongoDB connection string. The example uses a local MongoDB database named `taskdb`. For MongoDB Atlas, use the connection string provided by Atlas and keep credentials out of source control. The API stores documents in the `task` collection.
4. Start the API with `npm run dev` (auto-restarts during development) or `npm start`.
5. Confirm the server is available at `http://localhost:5500/`. The API listens on the port in `PORT`, or `5500` by default.
6. Import `api.json` into Postman, or open `api.http` in Visual Studio Code with the REST Client extension. In Postman, send **Create task** first; its test saves the returned `id` as `taskId` for the individual read, update, and delete requests. In REST Client, copy the returned `id` into `@taskId`.

The `.env` file is local configuration and must not be committed. A MongoDB database is created automatically when the first task is saved.

## Tests

Run `npm test` to execute the API route and validation tests. The tests stub database model methods, so they do not require a running MongoDB instance or modify stored tasks.

## Task fields

| Field | Type | Behavior |
| --- | --- | --- |
| `title` | String | Required; trimmed; 1–100 characters |
| `description` | String | Optional; trimmed; up to 1000 characters |
| `isCompleted` | Boolean | Defaults to `false` |
| `dueDate` | Date or `null` | Optional; defaults to `null` |
| `createdAt`, `updatedAt` | Date | Managed by Mongoose timestamps |

Task responses use `id` rather than MongoDB's `_id`.

## Endpoints

| Method | Path | Success response |
| --- | --- | --- |
| `POST` | `/api/tasks` | `201 Created` with the saved task |
| `GET` | `/api/tasks` | `200 OK` with an array; optional `?status=active`, `?status=completed`, or `?status=incomplete` |
| `GET` | `/api/tasks/:id` | `200 OK` with one task |
| `PUT` | `/api/tasks/:id` | `200 OK`; replaces task fields and requires `title` |
| `PATCH` | `/api/tasks/:id` | `200 OK`; updates only provided fields |
| `DELETE` | `/api/tasks/:id` | `204 No Content` |

Invalid request data returns `400`, missing tasks return `404`, and unexpected server/database errors return a generic `500` response. Detailed unexpected errors are logged on the server, not sent to clients.

The equivalent boolean filters `?isCompleted=true|false` and `?completed=true|false` are also supported. Active and incomplete tasks both have `isCompleted: false`.

The Postman Collection v2.1 export is [api.json](./api.json); it includes create, list/filter, individual read, update, and delete requests.

## Example create request

```http
POST http://localhost:5500/api/tasks
Content-Type: application/json

{
  "title": "Prepare assignment",
  "description": "Complete the REST API project"
}
```
