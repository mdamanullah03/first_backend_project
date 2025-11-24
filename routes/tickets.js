const express = require('express');
const Ticket = require('../models/Ticket');
const { verifyToken, checkRole } = require('../middleware/auth');
const { sendEmail, sendAdminEmail } = require('../utils/email');

const router = express.Router();

router.post('/', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const { title, description, priority, relatedUserId, assignedToId } = req.body;

    if (!title) {
      return res.status(400).json({ message: 'Title is required' });
    }

    const ticket = new Ticket({
      title,
      description,
      priority,
      createdBy: req.user && req.user.id,
      relatedUser: relatedUserId || undefined,
      assignedTo: assignedToId || undefined,
    });

    await ticket.save();

    const populated = await Ticket.findById(ticket._id)
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('relatedUser', 'name email role');

    try {
      if (populated.assignedTo && populated.assignedTo.email) {
        await sendEmail(
          populated.assignedTo.email,
          `New ticket assigned: ${populated.title}`,
          `A new ticket has been assigned to you.\nTitle: ${populated.title}\nPriority: ${populated.priority || 'N/A'}.`
        );
      }

      if (process.env.ADMIN_EMAIL) {
        await sendAdminEmail(
          `New ticket created: ${populated.title}`,
          `Created by: ${
            populated.createdBy && populated.createdBy.email
              ? populated.createdBy.email
              : 'N/A'
          }`
        );
      }
    } catch (emailError) {
      console.error('Error sending ticket creation email:', emailError.message);
    }

    res.status(201).json({ message: 'Ticket created', ticket: populated });
  } catch (error) {
    res.status(500).json({ message: 'Error creating ticket', error: error.message });
  }
});

router.get('/', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const { status, priority, assignedTo, createdBy } = req.query;
    const filter = {};

    if (status) {
      filter.status = status;
    }

    if (priority) {
      filter.priority = priority;
    }

    if (assignedTo) {
      filter.assignedTo = assignedTo;
    }

    if (createdBy) {
      filter.createdBy = createdBy;
    }

    const tickets = await Ticket.find(filter)
      .sort({ createdAt: -1 })
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('relatedUser', 'name email role');

    res.json(tickets);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching tickets', error: error.message });
  }
});

router.get('/:id', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('relatedUser', 'name email role');

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching ticket', error: error.message });
  }
});

router.patch('/:id/status', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatuses = ['Open', 'In Progress', 'Resolved', 'Closed'];

    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    const ticket = await Ticket.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    )
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('relatedUser', 'name email role');

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    try {
      if (ticket.createdBy && ticket.createdBy.email) {
        await sendEmail(
          ticket.createdBy.email,
          `Ticket status updated: ${ticket.title}`,
          `The status of your ticket is now: ${ticket.status}.`
        );
      }
    } catch (emailError) {
      console.error('Error sending ticket status email:', emailError.message);
    }

    res.json({ message: 'Ticket status updated', ticket });
  } catch (error) {
    res.status(500).json({ message: 'Error updating ticket status', error: error.message });
  }
});

router.patch('/:id/assign', verifyToken, checkRole('Admin', 'Manager'), async (req, res) => {
  try {
    const { assignedToId } = req.body;

    const update = { assignedTo: assignedToId || null };

    const ticket = await Ticket.findByIdAndUpdate(req.params.id, update, {
      new: true,
    })
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('relatedUser', 'name email role');

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    try {
      if (ticket.assignedTo && ticket.assignedTo.email) {
        await sendEmail(
          ticket.assignedTo.email,
          `Ticket assignment updated: ${ticket.title}`,
          `You have been assigned to this ticket. Current status: ${ticket.status}.`
        );
      }
    } catch (emailError) {
      console.error('Error sending ticket assignment email:', emailError.message);
    }

    res.json({ message: 'Ticket assignment updated', ticket });
  } catch (error) {
    res.status(500).json({ message: 'Error assigning ticket', error: error.message });
  }
});

module.exports = router;
