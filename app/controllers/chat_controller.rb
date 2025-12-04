class ChatController < ApplicationController
  def index
    # Główna strona chatu
  end

  def send_message
    message = params[:message]

    begin
      # Inicjalizacja i wysłanie zapytania do Ollama
      chat = RubyLLM.chat(
        provider: :ollama,
        model: "llama3.2"
      )

      response = chat.ask(message)

      # Wyciągnij tekst z odpowiedzi
      response_text = if response.is_a?(String)
                        response
      elsif response.respond_to?(:content)
                        response.content.respond_to?(:text) ? response.content.text : response.content.to_s
      else
                        response.to_s
      end

      render json: {
        response: response_text,
        success: true
      }
    rescue StandardError => e
      Rails.logger.error "Ollama error: #{e.class} - #{e.message}"
      Rails.logger.error e.backtrace.join("\n")

      render json: {
        error: "Błąd połączenia z Ollama: #{e.message}",
        success: false
      }, status: :internal_server_error
    end
  end
end
