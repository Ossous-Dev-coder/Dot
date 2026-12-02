import { ArrowUpRight, Code2, Compass, Lightbulb, PenLine } from 'lucide-react'

const suggestions = [
  { icon: Compass, label: 'Learn something', prompt: 'Explain how APIs work using a simple analogy.' },
  { icon: PenLine, label: 'Write a draft', prompt: 'Help me write a friendly follow-up email after a meeting.' },
  { icon: Code2, label: 'Build with code', prompt: 'Show me how to make an HTTP request in C#.' },
  { icon: Lightbulb, label: 'Brainstorm ideas', prompt: 'Suggest five small projects to practice backend development.' },
]

export function WelcomeScreen({ onPrompt }: { onPrompt: (prompt: string) => void }) {
  return (
    <section className="welcome">
      <div className="hero-mark" aria-hidden="true"><span /></div>
      <h1>Start with a <em>thought.</em></h1>
      <p>Ask Dot to explain an idea, write a draft, or help you get unstuck.</p>
      <div className="suggestions" aria-label="Suggested prompts">
        {suggestions.map(({ icon: Icon, label, prompt }) => (
          <button className="suggestion" type="button" key={label} onClick={() => onPrompt(prompt)}>
            <span className="suggestion-icon"><Icon size={17} aria-hidden="true" /></span>
            <span>{label}</span>
            <ArrowUpRight className="suggestion-arrow" size={15} aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  )
}