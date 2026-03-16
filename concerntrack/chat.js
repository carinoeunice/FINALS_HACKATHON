// AI ChatBot for ConcernTrack Student Page
// Mock AI responses using concern data

let chatMessages = [];
let isTyping = false;

function initChat() {
    const chatToggle = document.getElementById('chatToggle');
    const chatContainer = document.getElementById('chatContainer');
    const chatClose = document.getElementById('chatClose');
    
    if (!chatToggle || !chatContainer) return;

    chatToggle.addEventListener('click', () => {
        chatContainer.classList.add('chat-open');
        chatToggle.style.display = 'none';
        renderChatMessages();
    });

    chatClose.addEventListener('click', () => {
        chatContainer.classList.remove('chat-open');
        chatToggle.style.display = 'block';
    });

    document.getElementById('chatInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendMessage();
    });

    document.getElementById('chatSendBtn').addEventListener('click', sendMessage);

    // Welcome message
    addMessage('AI', 'Hi! I\\'m ConcernTrack Assistant. Ask about your concerns (e.g., \\"show my concerns\\", \\"status #123\\", \\"how to submit\\") or type \\"help\\" for commands.', true);
}

async function sendMessage() {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    if (!message || isTyping) return;

    addMessage('You', message);
    input.value = '';

    isTyping = true;
    document.getElementById('aiTyping').style.display = 'block';
    renderChatMessages();

    const response = await getAIResponse(message.toLowerCase());

    isTyping = false;
    document.getElementById('aiTyping').style.display = 'none';
    addMessage('AI', response, true);
    renderChatMessages();
}

async function getAIResponse(query) {
    const openAiKey = getOpenAIKey();
    if (openAiKey) {
        const reply = await getOpenAIReply(query, openAiKey);
        if (reply) return reply;
    }

    const userConcerns = concerns.filter(c => c.studentId === currentUser.id);
    const userConcernIds = userConcerns.map(c => c.id.slice(-4));

    if (query.includes('help') || query.includes('commands')) {
        return `Available commands:\n• "show my concerns" - List your concerns\n• "status #ID" (e.g., status #123) - Check status\n• "how to submit" - Submission guide\n• "clear" - Clear chat`;
    }

    if (query.includes('show my concerns') || query.includes('my concerns')) {
        if (userConcerns.length === 0) {
            return 'No concerns found. Submit one using the form above!';
        }
        const list = userConcerns.slice(0, 5).map(c => `#${c.id.slice(-4)}: ${c.status} (${c.category})`).join('\\n');
        return `Your concerns (latest 5):\\n${list}\\n... (view full list above)`;
    }

    if (query.includes('status') || query.includes('check')) {
        const idMatch = query.match(/#?(\\d{3,})/);
        if (idMatch) {
            const concern = concerns.find(c => c.id.includes(idMatch[1]));
            if (concern && concern.studentId === currentUser.id) {
                return `#${concern.id.slice(-4)}: ${concern.status} (${concern.department})\\nSubmitted: ${formatDate(concern.timestamps.submitted)}\\nNext: ${STATUS_FLOW[concern.status]?.[0] || 'None'}`;
            }
            return `Concern #${idMatch[1]} not found or not yours. Your IDs: ${userConcernIds.slice(0,3).join(', ')}`;
        }
        return 'Use "status #123" format. Your recent IDs: ' + userConcernIds.slice(0,3).join(', ');
    }

    if (query.includes('submit') || query.includes('how to')) {
        return 'To submit: 1) Choose category/program 2) Describe issue 3) Add file if needed 4) Submit anonymously if preferred. Auto-routed to department!';
    }

    if (query.includes('clear')) {
        chatMessages = [];
        renderChatMessages();
        return 'Chat cleared!';
    }

    return `To use full AI responses, provide an OpenAI API key when prompted, otherwise ask concern-related questions.`;
}

function getOpenAIKey() {
    let key = localStorage.getItem('openai_api_key');
    if (!key) {
        key = prompt('Enter your OpenAI API key (sk-...):');
        if (key) {
            localStorage.setItem('openai_api_key', key.trim());
        }
    }
    return key;
}

async function getOpenAIReply(promptText, apiKey) {
    try {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: 'gpt-3.5-turbo',
                messages: [
                    { role: 'system', content: 'You are a helpful assistant for a student concern tracking web app.' },
                    { role: 'user', content: promptText }
                ],
                max_tokens: 200,
                temperature: 0.7
            })
        });

        const data = await response.json();
        if (data.error) {
            throw new Error(data.error.message || 'OpenAI error');
        }
        return data.choices?.[0]?.message?.content?.trim();
    } catch (error) {
        console.error('OpenAI API error:', error);
        return null;
    }
}

function addMessage(sender, text, isAI = false) {
    chatMessages.push({ sender, text, timestamp: Date.now() });
}

function renderChatMessages() {
    const messagesEl = document.getElementById('chatMessages');
    messagesEl.innerHTML = chatMessages.map(msg => `
        <div class="chat-message ${msg.sender === 'AI' ? 'ai-message' : 'user-message'}">
            <div class="message-bubble">
                ${msg.text.split('\\n').map(line => `<p>${line}</p>`).join('')}
            </div>
            <span class="message-time">${new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
        </div>
    `).join('') + '<div id="aiTyping" style="display:none;"><div class="typing-indicator"><span></span><span></span><span></span></div></div>';

    messagesEl.scrollTop = messagesEl.scrollHeight;
}

document.addEventListener('DOMContentLoaded', initChat);

