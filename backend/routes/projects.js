const express = require('express');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const User = require('../models/User');
const Notification = require('../models/Notification');
const auth = require('../middleware/auth');

module.exports = function (io) {
  const router = express.Router();

  // GET /api/projects -> all projects I own or am a member of
  router.get('/', auth, async (req, res) => {
    try {
      const projects = await Project.find({
        $or: [{ owner: req.userId }, { members: req.userId }],
      })
        .populate('owner', 'name email avatar')
        .populate('members', 'name email avatar')
        .sort({ createdAt: -1 });
      res.json(projects);
    } catch (err) {
      res.status(500).json({ message: 'Failed to load projects.', error: err.message });
    }
  });

  // POST /api/projects -> create a project
  router.post('/', auth, async (req, res) => {
    try {
      const { name, description } = req.body;
      if (!name || !name.trim()) {
        return res.status(400).json({ message: 'Project name is required.' });
      }
      const project = await Project.create({
        name,
        description: description || '',
        owner: req.userId,
        members: [req.userId],
      });
      const populated = await project.populate([
        { path: 'owner', select: 'name email avatar' },
        { path: 'members', select: 'name email avatar' },
      ]);
      res.status(201).json(populated);
    } catch (err) {
      res.status(500).json({ message: 'Failed to create project.', error: err.message });
    }
  });

  // GET /api/projects/:id -> single project with tasks
  router.get('/:id', auth, async (req, res) => {
    try {
      const project = await Project.findById(req.params.id)
        .populate('owner', 'name email avatar')
        .populate('members', 'name email avatar');
      if (!project) return res.status(404).json({ message: 'Project not found.' });

      const isMember = project.members.some((m) => m._id.toString() === req.userId);
      if (!isMember) return res.status(403).json({ message: 'You are not a member of this project.' });

      const tasks = await Task.find({ project: project._id })
        .populate('assignee', 'name email avatar')
        .populate('createdBy', 'name email avatar')
        .sort({ order: 1, createdAt: 1 });

      res.json({ project, tasks });
    } catch (err) {
      res.status(500).json({ message: 'Failed to load project.', error: err.message });
    }
  });

  // POST /api/projects/:id/members -> add a member by email
  router.post('/:id/members', auth, async (req, res) => {
    try {
      const project = await Project.findById(req.params.id);
      if (!project) return res.status(404).json({ message: 'Project not found.' });
      if (project.owner.toString() !== req.userId) {
        return res.status(403).json({ message: 'Only the project owner can add members.' });
      }

      const { email } = req.body;
      const user = await User.findOne({ email: (email || '').toLowerCase() });
      if (!user) return res.status(404).json({ message: 'No user found with that email.' });

      if (project.members.some((m) => m.toString() === user._id.toString())) {
        return res.status(400).json({ message: 'User is already a member.' });
      }

      project.members.push(user._id);
      await project.save();

      const notif = await Notification.create({
        user: user._id,
        message: `You were added to project "${project.name}".`,
        link: project._id.toString(),
      });
      io.to(`user:${user._id}`).emit('notification:new', notif);

      const populated = await project.populate('members', 'name email avatar');
      io.to(`project:${project._id}`).emit('project:memberAdded', { projectId: project._id, member: user.toSafeObject ? user.toSafeObject() : user });

      res.json(populated);
    } catch (err) {
      res.status(500).json({ message: 'Failed to add member.', error: err.message });
    }
  });

  // DELETE /api/projects/:id -> delete project (owner only)
  router.delete('/:id', auth, async (req, res) => {
    try {
      const project = await Project.findById(req.params.id);
      if (!project) return res.status(404).json({ message: 'Project not found.' });
      if (project.owner.toString() !== req.userId) {
        return res.status(403).json({ message: 'Only the project owner can delete this project.' });
      }
      const tasks = await Task.find({ project: project._id });
      const taskIds = tasks.map((t) => t._id);
      await Comment.deleteMany({ task: { $in: taskIds } });
      await Task.deleteMany({ project: project._id });
      await project.deleteOne();
      res.json({ message: 'Project deleted.' });
    } catch (err) {
      res.status(500).json({ message: 'Failed to delete project.', error: err.message });
    }
  });

  return router;
};
