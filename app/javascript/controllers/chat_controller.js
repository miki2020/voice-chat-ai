import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  connect() {
    this.setupEventListeners()
    this.initializeSpeechSynthesis()
    this.initializeSpeechRecognition()
    this.autoReadEnabled = false
    this.isRecording = false
    this.silenceTimer = null
  }

  initializeSpeechSynthesis() {
    this.synth = window.speechSynthesis
    this.voices = []
    
    // Załaduj dostępne głosy
    const loadVoices = () => {
      this.voices = this.synth.getVoices()
      this.populateVoiceSelect()
    }
    
    loadVoices()
    
    // Chrome i Safari wymagają event listener
    if (this.synth.onvoiceschanged !== undefined) {
      this.synth.onvoiceschanged = loadVoices
    }
  }

  initializeSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    
    if (!SpeechRecognition) {
      console.warn('Speech Recognition API nie jest wspierane w tej przeglądarce')
      const micButton = document.getElementById('mic-button')
      if (micButton) {
        micButton.disabled = true
        micButton.title = 'Rozpoznawanie mowy nie jest wspierane'
      }
      return
    }
    
    this.recognition = new SpeechRecognition()
    this.recognition.continuous = true
    this.recognition.interimResults = true
    this.recognition.lang = 'pl-PL'
    
    this.recognition.onresult = (event) => {
      let interimTranscript = ''
      let finalTranscript = ''
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript
        if (event.results[i].isFinal) {
          finalTranscript += transcript + ' '
        } else {
          interimTranscript += transcript
        }
      }
      
      const input = document.getElementById('message-input')
      if (input) {
        if (finalTranscript) {
          input.value += finalTranscript
        }
        
        // Resetuj timer ciszy po każdym rozpoznanym tekście
        this.resetSilenceTimer()
      }
    }
    
    this.recognition.onerror = (event) => {
      console.error('Błąd rozpoznawania mowy:', event.error)
      this.stopRecording()
    }
    
    this.recognition.onend = () => {
      if (this.isRecording) {
        // Jeśli nadal nagrywamy, uruchom ponownie
        this.recognition.start()
      }
    }
  }

  startRecording() {
    if (!this.recognition) return
    
    this.isRecording = true
    this.recognition.start()
    
    const micButton = document.getElementById('mic-button')
    if (micButton) {
      micButton.classList.add('recording')
      micButton.textContent = '🎤 Nagrywanie...'
    }
    
    // Ustaw timer ciszy (10 sekund)
    this.resetSilenceTimer()
  }

  stopRecording() {
    if (!this.recognition) return
    
    this.isRecording = false
    this.recognition.stop()
    
    const micButton = document.getElementById('mic-button')
    if (micButton) {
      micButton.classList.remove('recording')
      micButton.textContent = '🎤 Dyktuj'
    }
    
    // Wyczyść timer ciszy
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer)
      this.silenceTimer = null
    }
  }

  toggleRecording() {
    if (this.isRecording) {
      this.stopRecording()
    } else {
      this.startRecording()
    }
  }

  resetSilenceTimer() {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer)
    }
    
    this.silenceTimer = setTimeout(() => {
      const input = document.getElementById('message-input')
      if (input && input.value.trim()) {
        // Zatrzymaj nagrywanie i wyślij wiadomość
        this.stopRecording()
        
        // Symuluj submit formularza
        const form = document.getElementById('chat-form')
        if (form) {
          form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
        }
      }
    }, 10000) // 10 sekund ciszy
  }

  populateVoiceSelect() {
    const voiceSelect = document.getElementById('voice-select')
    if (!voiceSelect) return
    
    voiceSelect.innerHTML = ''
    
    this.voices.forEach((voice, index) => {
      const option = document.createElement('option')
      option.value = index
      option.textContent = `${voice.name} (${voice.lang})`
      
      // Domyślnie wybierz polski głos jeśli dostępny
      if (voice.lang.startsWith('pl')) {
        option.selected = true
      }
      
      voiceSelect.appendChild(option)
    })
  }

  speakText(text) {
    if (!this.synth) return
    
    // Anuluj poprzednią mowę
    this.synth.cancel()
    
    const utterance = new SpeechSynthesisUtterance(text)
    
    // Pobierz wybrany głos
    const voiceSelect = document.getElementById('voice-select')
    if (voiceSelect && this.voices[voiceSelect.value]) {
      utterance.voice = this.voices[voiceSelect.value]
    }
    
    // Pobierz ustawienia z kontrolek
    const rateInput = document.getElementById('voice-rate')
    const pitchInput = document.getElementById('voice-pitch')
    const volumeInput = document.getElementById('voice-volume')
    
    utterance.rate = rateInput ? parseFloat(rateInput.value) : 1.0
    utterance.pitch = pitchInput ? parseFloat(pitchInput.value) : 1.0
    utterance.volume = volumeInput ? parseFloat(volumeInput.value) : 1.0
    
    // Pokaż przycisk stop podczas odczytywania
    utterance.onstart = () => {
      const stopButton = document.getElementById('stop-speech-button')
      if (stopButton) {
        stopButton.style.display = 'inline-block'
      }
    }
    
    utterance.onend = () => {
      const stopButton = document.getElementById('stop-speech-button')
      if (stopButton) {
        stopButton.style.display = 'none'
      }
    }
    
    this.synth.speak(utterance)
  }

  stopSpeech() {
    if (this.synth) {
      this.synth.cancel()
      const stopButton = document.getElementById('stop-speech-button')
      if (stopButton) {
        stopButton.style.display = 'none'
      }
    }
  }

  updateSliderValue(sliderId, displayId) {
    const slider = document.getElementById(sliderId)
    const display = document.getElementById(displayId)
    if (slider && display) {
      display.textContent = slider.value
    }
  }

  toggleAutoRead() {
    this.autoReadEnabled = !this.autoReadEnabled
    const button = document.getElementById('auto-read-button')
    if (button) {
      button.textContent = this.autoReadEnabled ? '🔊 Auto-odczyt: ON' : '🔇 Auto-odczyt: OFF'
      button.classList.toggle('active', this.autoReadEnabled)
    }
  }

  setupEventListeners() {
    const form = document.getElementById('chat-form')
    if (form) {
      form.addEventListener('submit', this.handleSubmit.bind(this))
    }
    
    const autoReadButton = document.getElementById('auto-read-button')
    if (autoReadButton) {
      autoReadButton.addEventListener('click', this.toggleAutoRead.bind(this))
    }
    
    const stopButton = document.getElementById('stop-speech-button')
    if (stopButton) {
      stopButton.addEventListener('click', this.stopSpeech.bind(this))
    }
    
    const toggleSettingsButton = document.getElementById('toggle-settings-button')
    if (toggleSettingsButton) {
      toggleSettingsButton.addEventListener('click', this.toggleSettings.bind(this))
    }
    
    // Dodaj event listenery dla sliderów
    const rateSlider = document.getElementById('voice-rate')
    const pitchSlider = document.getElementById('voice-pitch')
    const volumeSlider = document.getElementById('voice-volume')
    
    if (rateSlider) {
      rateSlider.addEventListener('input', () => this.updateSliderValue('voice-rate', 'rate-value'))
    }
    if (pitchSlider) {
      pitchSlider.addEventListener('input', () => this.updateSliderValue('voice-pitch', 'pitch-value'))
    }
    if (volumeSlider) {
      volumeSlider.addEventListener('input', () => this.updateSliderValue('voice-volume', 'volume-value'))
    }
    
    const micButton = document.getElementById('mic-button')
    if (micButton) {
      micButton.addEventListener('click', this.toggleRecording.bind(this))
    }
  }

  toggleSettings() {
    const settings = document.getElementById('voice-settings')
    if (settings) {
      settings.classList.toggle('hidden')
      const button = document.getElementById('toggle-settings-button')
      if (button) {
        button.textContent = settings.classList.contains('hidden') ? '⚙️ Pokaż ustawienia' : '⚙️ Ukryj ustawienia'
      }
    }
  }

  async handleSubmit(event) {
    event.preventDefault()
    
    const input = document.getElementById('message-input')
    const sendButton = document.getElementById('send-button')
    const messagesContainer = document.getElementById('chat-messages')
    const loading = document.getElementById('loading')
    const message = input.value.trim()
    
    if (!message) return
    
    // Dodaj wiadomość użytkownika do chatu
    this.addMessage(message, 'user')
    
    // Wyczyść input i zablokuj przycisk
    input.value = ''
    sendButton.disabled = true
    loading.classList.add('active')
    
    try {
      // Pobierz CSRF token
      const csrfToken = document.querySelector('[name="csrf-token"]').content
      
      // Wyślij zapytanie do serwera
      const response = await fetch('/chat/send_message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken
        },
        body: JSON.stringify({ message: message })
      })
      
      const data = await response.json()
      
      if (data.success) {
        this.addMessage(data.response, 'assistant')
        
        // Odczytaj odpowiedź jeśli auto-odczyt jest włączony
        if (this.autoReadEnabled) {
          this.speakText(data.response)
        }
      } else {
        this.addMessage(data.error || 'Wystąpił błąd', 'error')
      }
    } catch (error) {
      this.addMessage('Błąd połączenia: ' + error.message, 'error')
    } finally {
      sendButton.disabled = false
      loading.classList.remove('active')
      input.focus()
    }
  }
  
  formatMessage(text) {
    // Konwertuj markdown-style code blocks na HTML
    let formatted = text
    
    // Bloki kodu z ``` (wieloliniowe)
    formatted = formatted.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
      const language = lang ? ` data-language="${lang}"` : ''
      return `<pre${language}><code>${this.escapeHtml(code.trim())}</code></pre>`
    })
    
    // Inline kod z `
    formatted = formatted.replace(/`([^`]+)`/g, '<code>$1</code>')
    
    // Pogrubienie **tekst**
    formatted = formatted.replace(/\*\*([^\*]+)\*\*/g, '<strong>$1</strong>')
    
    // Kursywa *tekst*
    formatted = formatted.replace(/\*([^\*]+)\*/g, '<em>$1</em>')
    
    // Nowe linie
    formatted = formatted.replace(/\n/g, '<br>')
    
    return formatted
  }
  
  escapeHtml(text) {
    const div = document.createElement('div')
    div.textContent = text
    return div.innerHTML
  }
  
  addMessage(text, type) {
    const messagesContainer = document.getElementById('chat-messages')
    const messageDiv = document.createElement('div')
    messageDiv.className = `message ${type}`
    
    // Stwórz kontener dla treści
    const contentDiv = document.createElement('div')
    contentDiv.className = 'message-content'
    contentDiv.innerHTML = this.formatMessage(text)
    messageDiv.appendChild(contentDiv)
    
    // Dodaj przycisk odczytu dla wiadomości asystenta
    if (type === 'assistant') {
      const speakButton = document.createElement('button')
      speakButton.className = 'speak-button'
      speakButton.textContent = '🔊'
      speakButton.title = 'Odczytaj tę wiadomość'
      speakButton.onclick = () => this.speakText(text)
      messageDiv.appendChild(speakButton)
    }
    
    messagesContainer.appendChild(messageDiv)
    
    // Przewiń do dołu
    messagesContainer.scrollTop = messagesContainer.scrollHeight
  }
}
