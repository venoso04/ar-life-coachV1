class ConversationManager {
  constructor(conversationId) {
    this.conversationId = conversationId;
    this.history = [];
    this.maxHistory = 10; // Keep last 10 exchanges
  }

  addMessage(role, content) {
    this.history.push({ role, content });
    
    // Trim history if too long
    if (this.history.length > this.maxHistory * 2) {
      this.history = this.history.slice(-this.maxHistory * 2);
    }
  }

  getHistory() {
    return this.history;
  }

  clearHistory() {
    this.history = [];
  }

  getConversationId() {
    return this.conversationId;
  }
}

export default ConversationManager;
