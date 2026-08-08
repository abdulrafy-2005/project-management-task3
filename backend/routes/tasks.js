const express = require('express');
const Task = require('../models/Task');
const Project = require('../models/Project');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const auth = require('../middleware/auth');

async function assertMember(projectId, userId) {
  const project = await Project.findById(projectId);
  if (!project) return { error: 'Project not found.', code: 404 };
  const isMember = project.members.some((m) => m.toString() === userId);
  if (!isMember) return { error: 'You are not a member of this project.', code: 403 };
  return { project };
}

module.exports = function (io) {
  const router = express.Router();

  // POST /api/tasks -> create a task in a project
  router.post('/', auth, async (req, res) => {
    try {
      const { projectId, title, description, assignee, dueDate, status } = req.body;
      const check = await assertMember(projectId, req.userId);
      if (check.error) return res.status(check.code).json({ message: check.error });

      if (!title || !title.trim()) {
        return res.status(400).json({ message: 'Task title is required.' });
      }

      const count = await Task.countDocuments({ project: projectId, status: status || 'todo' });

      const task = await Task.create({
        project: projectId,
        title,
        description: description || '',
        status: status || 'todo',
        assignee: assignee || null,
        createdBy: req.userId,
        dueDate: dueDate || null,
        order: count,
      });

      const populated = await task.populate([
        { path: 'assignee', select: 'name email avatar' },
        { path: 'createdBy', select: 'name email avatar' },
      ]);

      io.to(`project:${projectId}`).emit('task:created', populated);

      if (assignee && assignee !== req.userId) {
        const notif = await Notification.create({
          user: assignee,
          message: `You were assigned a new task: "${title}".`,
          link: projectId,
        });
        io.to(`user:${assignee}`).emit('notification:new', notif);
      }

      res.status(201).json(populated);
    } catch (err) {
      res.status(500).json({ message: 'Failed to create task.', error: err.message });
    }
  });

  // PATCH /api/tasks/:id -> update task (status, assignee, title, description, dueDate)
  router.patch('/:id', auth, async (req, res) => {
    try {
      const task = await Task.findById(req.params.id);
      if (!task) return res.status(404).json({ message: 'Task not found.' });

      const check = await assertMember(task.project, req.userId);
      if (check.error) return res.status(check.code).json({ message: check.error });

      const prevAssignee = task.assignee ? task.assignee.toString() : null;

      const allowed = ['title', 'description', 'status', 'assignee', 'dueDate', 'order'];
      allowed.forEach((field) => {
        if (req.body[field] !== undefined) task[field] = req.body[field] || null;
      });
      await task.save();

      const populated = await task.populate([
        { path: 'assignee', select: 'name email avatar' },
        { path: 'createdBy', select: 'name email avatar' },
      ]);

      io.to(`project:${task.project}`).emit('task:updated', populated);

      const newAssignee = task.assignee ? task.assignee._id.toString() : null;
      if (newAssignee && newAssignee !== prevAssignee && newAssignee !== req.userId) {
        const notif = await Notification.create({
          user: newAssignee,
          message: `You were assigned to task: "${task.title}".`,
          link: task.project.toString(),
        });
        io.to(`user:${newAssignee}`).emit('notification:new', notif);
      }

      res.json(populated);
    } catch (err) {
      res.status(500).json({ message: 'Failed to update task.', error: err.message });
    }
  });

  // DELETE /api/tasks/:id
  router.delete('/:id', auth, async (req, res) => {
    try {
      const task = await Task.findById(req.params.id);
      if (!task) return res.status(404).json({ message: 'Task not found.' });

      const check = await assertMember(task.project, req.userId);
      if (check.error) return res.status(check.code).json({ message: check.error });

      await Comment.deleteMany({ task: task._id });
      await task.deleteOne();

      io.to(`project:${task.project}`).emit('task:deleted', { taskId: task._id, projectId: task.project });
      res.json({ message: 'Task deleted.' });
    } catch (err) {
      res.status(500).json({ message: 'Failed to delete task.', error: err.message });
    }
  });

  // GET /api/tasks/:id/comments
  router.get('/:id/comments', auth, async (req, res) => {
    try {
      const comments = await Comment.find({ task: req.params.id })
        .sort({ createdAt: 1 })
        .populate('author', 'name email avatar');
      res.json(comments);
    } catch (err) {
      res.status(500).json({ message: 'Failed to load comments.', error: err.message });
    }
  });

  // POST /api/tasks/:id/comments
  router.post('/:id/comments', auth, async (req, res) => {
    try {
      const task = await Task.findById(req.params.id);
      if (!task) return res.status(404).json({ message: 'Task not found.' });

      const check = await assertMember(task.project, req.userId);
      if (check.error) return res.status(check.code).json({ message: check.error });

      const { content } = req.body;
      if (!content || !content.trim()) {
        return res.status(400).json({ message: 'Comment cannot be empty.' });
      }

      const comment = await Comment.create({ task: task._id, author: req.userId, content });
      const populated = await comment.populate('author', 'name email avatar');

      io.to(`project:${task.project}`).emit('comment:added', { taskId: task._id, comment: populated });

      if (task.assignee && task.assignee.toString() !== req.userId) {
        const notif = await Notification.create({
          user: task.assignee,
          message: `New comment on task: "${task.title}".`,
          link: task.project.toString(),
        });
        io.to(`user:${task.assignee}`).emit('notification:new', notif);
      }

      res.status(201).json(populated);
    } catch (err) {
      res.status(500).json({ message: 'Failed to add comment.', error: err.message });
    }
  });

  return router;
};
