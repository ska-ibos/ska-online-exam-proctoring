const initProctorSocket = (io) => {
  io.on('connection', (socket) => {
    console.log(`[Socket.io] Client connected: ${socket.id}`);

    // Admin joins proctoring room to receive live student updates
    socket.on('join_proctor_room', () => {
      socket.join('proctor_room');
      console.log(`[Socket.io] Socket ${socket.id} joined 'proctor_room'`);
    });

    socket.on('leave_proctor_room', () => {
      socket.leave('proctor_room');
      console.log(`[Socket.io] Socket ${socket.id} left 'proctor_room'`);
    });

    socket.on('disconnect', () => {
      console.log(`[Socket.io] Client disconnected: ${socket.id}`);
    });
  });
};

module.exports = initProctorSocket;
