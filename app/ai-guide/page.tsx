"use client";

import "./ai-guide.css";

import {
  createContext,
  cloneElement,
  isValidElement,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCart } from "@/app/context/cartContext";
import { shouldUnoptimizeProductImage } from "@/lib/image-url";
import PharmacyCallChooser from "@/components/PharmacyCallChooser";
import BrandLogo from "@/components/BrandLogo";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  ChevronDown,
  Heart,
  HeartPulse,
  Leaf,
  Menu,
  Mic,
  Pill,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Thermometer,
  Wind,
  X,
  Zap,
} from "lucide-react";

type DialogContextValue = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const DialogContext = createContext<DialogContextValue | null>(null);

function Dialog({
  open = false,
  onOpenChange = () => {},
  children,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <DialogContext.Provider value={{ open, onOpenChange }}>{children}</DialogContext.Provider>
  );
}

function DialogTrigger({
  asChild = false,
  children,
}: {
  asChild?: boolean;
  children: ReactNode;
}) {
  const context = useContext(DialogContext);
  if (asChild && isValidElement(children)) {
    const trigger = children as ReactElement<{
      onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
    }>;
    return cloneElement(trigger, {
      onClick: (event: MouseEvent<HTMLButtonElement>) => {
        trigger.props.onClick?.(event);
        context?.onOpenChange(true);
      },
    });
  }
  return (
    <button type="button" onClick={() => context?.onOpenChange(true)}>
      {children}
    </button>
  );
}

function DialogContent({
  children,
  className,
  side,
}: {
  children: ReactNode;
  className?: string;
  side?: "left" | "right" | "top" | "bottom";
}) {
  const context = useContext(DialogContext);
  if (!context?.open) return null;
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: side === "left" ? "flex-start" : "center",
        background: "rgba(24, 35, 31, 0.42)",
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) context.onOpenChange(false);
      }}
    >
      <div role="dialog" aria-modal="true" className={className}>
        {children}
      </div>
    </div>
  );
}

function DialogTitle({ children }: { children: ReactNode }) {
  return <div role="heading" aria-level={2}>{children}</div>;
}

function DialogDescription({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={className}>{children}</p>;
}

const Sheet = Dialog;
const SheetContent = DialogContent;
const SheetDescription = DialogDescription;
const SheetTitle = DialogTitle;
const SheetTrigger = DialogTrigger;

type RecommendedProduct = {
  id: string;
  name: string;
  price: number;
  category: string;
  imageUrl?: string | null;
  prescriptionRequired?: boolean | null;
  reason: string;
};
type Message = {
  id: number;
  role: "user" | "assistant";
  content: string;
  time: string;
  recommendations?: RecommendedProduct[];
};
type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult:
    | ((event: {
        results: { [index: number]: { [index: number]: { transcript: string } } };
      }) => void)
    | null;
  addEventListener: (type: "error", listener: () => void) => void;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
declare global {
  interface Window {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  }
}
const topics = [
  {
    title: "Headache",
    detail: "Find a little relief",
    question: "I have a headache",
    icon: HeartPulse,
    tone: "sage",
  },
  {
    title: "Fever & chills",
    detail: "Feel like yourself again",
    question: "Fever and chills",
    icon: Thermometer,
    tone: "peach",
  },
  {
    title: "Stomach pain",
    detail: "A calmer, happier tummy",
    question: "Stomach pain",
    icon: Leaf,
    tone: "sand",
  },
  {
    title: "Cough & cold",
    detail: "Breathe a little easier",
    question: "Cough and cold",
    icon: Wind,
    tone: "blue",
  },
  {
    title: "Vitamins & wellness",
    detail: "Support your everyday",
    question: "I need vitamins",
    icon: Pill,
    tone: "lavender",
  },
  {
    title: "Feeling weak",
    detail: "Get your energy back",
    question: "I feel weak",
    icon: Zap,
    tone: "pink",
  },
];

function Brand({ small = false }: { small?: boolean }) {
  return (
    <div className={`brand ${small ? "brand-small" : ""}`}>
      <BrandLogo size={42} className="brand-mark-image" />
      <span>
        comfort<span className="brand-ai"> AI</span>
        <span className="brand-subtitle">A little care. A lot of comfort.</span>
      </span>
    </div>
  );
}
function Navigation({ onNew }: { onNew: () => void }) {
  return (
    <>
      <button className="new-chat" onClick={onNew}>
        <Plus size={17} /> New conversation <span>↗</span>
      </button>
      <p className="nav-label">YOUR WELLNESS SPACE</p>
      <nav className="side-nav" aria-label="Main navigation">
        <button className="nav-item active" aria-current="page" onClick={onNew}>
          <Sparkles size={18} /> Comfort AI <span className="mini-tag">AI</span>
        </button>
        <button className="nav-item" onClick={() => (window.location.href = "/shop")}>
          <ShoppingBag size={18} /> Browse pharmacy <ArrowRight size={14} className="nav-arrow" />
        </button>
        <PharmacyCallChooser className="nav-item"><Stethoscope size={18} /> Talk to a pharmacist</PharmacyCallChooser>
      </nav>
      <div className="sidebar-bottom">
        <div className="care-card">
          <span className="care-icon">
            <Heart size={19} />
          </span>
          <h3>Real people. Real care.</h3>
          <p>Sometimes, a conversation with a pharmacist is all you need.</p>
          <PharmacyCallChooser className="care-link">Let’s talk <ArrowRight size={14} /></PharmacyCallChooser>
          <Leaf className="care-leaf" size={84} strokeWidth={0.7} />
        </div>
        <button className="back-shop" onClick={() => (window.location.href = "/")}>
          <ArrowLeft size={15} /> Back to pharmacy
        </button>
        <div className="profile">
          <span className="profile-avatar">Y</span>
          <div>
            <strong>Your wellness space</strong>
            <small>Take care of yourself</small>
          </div>
          <Heart size={15} />
        </div>
      </div>
    </>
  );
}
export default function ComfortGuide() {
  const router = useRouter();
  const { cartCount, addToCart } = useCart();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(true);
  const [modal, setModal] = useState("");
  const [recording, setRecording] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [addedProducts, setAddedProducts] = useState<Record<string, boolean>>({});
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(true);
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (messages.length)
      endRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "nearest",
      });
  }, [messages, loading]);
  function reset() {
    recognitionRef.current?.abort();
    setRecording(false);
    setVoiceNotice("");
    setLoading(false);
    setMessages([]);
    setInput("");
    setMobileOpen(false);
    inputRef.current?.focus();
  }
  async function send(text: string) {
    if (!text.trim() || loading) return;
    const time = new Date().toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" });
    const nextMessages = [...messages, { id: messages.length + 1, role: "user" as const, content: text.trim(), time }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);
    try {
      const response = await fetch("/api/ai-guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages.map(({ role, content }) => ({ role, content })) }),
      });
      const data = (await response.json()) as {
        message?: string;
        recommendations?: RecommendedProduct[];
        error?: string;
      };
      if (!response.ok) throw new Error(data.error ?? "AI guide request failed.");
      setMessages((current) => [...current, {
        id: nextMessages.length + 1,
        role: "assistant",
        content: data.message?.replace(/\*/g, "").trim() ?? "Please speak with a pharmacist for guidance.",
        recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
        time,
      }]);
    } catch (error) {
      console.error(error);
      setMessages((current) => [...current, {
        id: nextMessages.length + 1,
        role: "assistant",
        content: error instanceof Error && error.message
          ? error.message
          : "Sorry, I’m having trouble connecting. Please try again.",
        time,
      }]);
    } finally {
      setLoading(false);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void send(input);
  }
  function addRecommendedProduct(messageId: number, product: RecommendedProduct) {
    const key = `${messageId}:${product.id}`;
    addToCart({
      id: product.id,
      name: product.name,
      price: Number(product.price) || 0,
      image: product.imageUrl ?? "",
      category: product.category,
      quantity: 1,
    });
    setAddedProducts((current) => ({ ...current, [key]: true }));
  }
  function voice() {
    if (recording) {
      recognitionRef.current?.stop();
      return;
    }
    const Constructor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Constructor) {
      setVoiceNotice(
        "Voice input is not supported in this browser. You can type your message instead.",
      );
      return;
    }
    const recognition = new Constructor();
    recognition.lang = "en-GH";
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) {
        setInput((current) => `${current} ${transcript}`.trim());
        setVoiceNotice("Voice captured. Review your message before sending.");
      }
    };
    recognition.addEventListener("error", () => {
      setRecording(false);
      setVoiceNotice(
        "Voice input couldn’t start. Check your microphone permission or type instead.",
      );
    });
    recognition.onend = () => setRecording(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setRecording(true);
      setVoiceNotice("Listening… speak now.");
    } catch {
      setVoiceNotice("Voice input couldn’t start. Please type your message instead.");
    }
  }
  const information = {
    title: "A guide, not a diagnosis",
    text: "Comfort AI is a wellness guide, not a substitute for professional medical advice. Always consult a licensed pharmacist or doctor for serious or persistent symptoms. If you think you’re having a medical emergency, seek urgent medical help.",
  };
  return (
    <div className="comfort-app">
      <aside className="desktop-sidebar">
        <Brand />
        <Navigation onNew={reset} />
        <div className="sidebar-footnote">
          <ShieldCheck size={12} /> Thoughtfully designed around you
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <button className="icon-button mobile-menu" aria-label="Open menu">
                  <Menu size={21} />
                </button>
              </SheetTrigger>
              <SheetContent side="left" className="mobile-sheet">
                <SheetTitle>
                  <Brand small />
                </SheetTitle>
                <SheetDescription className="sr-only">Your wellness navigation</SheetDescription>
                <Navigation onNew={reset} />
              </SheetContent>
            </Sheet>
            <span className="page-name">Your health guide</span>
            <span className="topbar-divider" />
            <span className="topbar-subtitle">A little support, whenever you need it</span>
            <span className="mobile-brand">
              comfort <b>AI</b>
            </span>
          </div>
          <div className="topbar-right">
            <span className="availability">
              <span /> Here for you
            </span>
            <button
              className="icon-button bag-button"
              aria-label="Open pharmacy cart"
              onClick={() => router.push("/cart")}
            >
              <ShoppingBag size={19} />
              <span className="cart-count">{cartCount}</span>
            </button>
          </div>
        </header>
        <div className="pharmacist-banner">
          <div>
            <ShieldCheck size={17} />
            <span>
              A human touch, when you need it.
              <span className="banner-extra"> Our pharmacists are here to help.</span>
            </span>
          </div>
          <PharmacyCallChooser className="pharmacist-link">
            Talk to a pharmacist <ArrowUpRight />
          </PharmacyCallChooser>
        </div>
        <main className={`main-scroll ${messages.length ? "has-conversation" : ""}`}>
          <div className="content-wrap">
            <section className="welcome">
              <div className="wellness-emblem" aria-hidden="true">
                <span className="emblem-orbit orbit-one" />
                <span className="emblem-orbit orbit-two" />
                <HeartPulse size={38} strokeWidth={1.25} />
                <span className="emblem-sparkle">
                  <Sparkles size={14} />
                </span>
              </div>
              <div className="eyebrow">
                <span /> YOUR EVERYDAY WELLNESS COMPANION
              </div>
              <h1>
                A little care goes
                <br />a long way<span className="heading-dot">.</span>
              </h1>
              <p className="welcome-description">
                Not feeling quite yourself? You’re in the right place.
                <br className="desktop-break" /> Tell me how you feel, and let’s find a helpful next
                step together.
              </p>
            </section>
            {!messages.length && (
              <section className="topics-section" aria-labelledby="topics-heading">
                <div className="section-label">
                  <h2 id="topics-heading">What’s on your mind today?</h2>
                  <span>Choose a topic or ask anything below</span>
                </div>
                <div className="topic-grid">
                  {topics.map(({ title, detail, question, icon: Icon, tone }, index) => (
                    <button
                      className="topic-card"
                      style={{ animationDelay: `${index * 55}ms` }}
                      key={title}
                      onClick={() => send(question)}
                    >
                      <span className={`topic-icon ${tone}`}>
                        <Icon size={21} strokeWidth={1.6} />
                      </span>
                      <span className="topic-copy">
                        <strong>{title}</strong>
                        <small>{detail}</small>
                      </span>
                      <ArrowRight size={16} className="topic-arrow" />
                    </button>
                  ))}
                </div>
              </section>
            )}
            <section className="conversation" aria-label="Conversation" aria-live="polite">
              <div className="message-row">
                <span className="assistant-avatar">
                  <HeartPulse size={18} strokeWidth={1.5} />
                </span>
                <div className="assistant-message opening-message">
                  <div className="message-label">
                    Comfort AI <span>YOUR HEALTH GUIDE</span>
                    <Sparkles size={12} />
                  </div>
                  <p>
                    Hi, I’m Comfort AI. <span className="hello-wave">👋</span>
                    <br />
                    Think of me as a little extra support for your everyday health. Share what’s
                    bothering you, and we’ll take it one step at a time.
                  </p>
                  <span className="message-time">Here whenever you need me</span>
                </div>
              </div>
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`message-row ${message.role === "user" ? "user-row" : ""}`}
                >
                  <span className={message.role === "user" ? "user-avatar" : "assistant-avatar"}>
                    {message.role === "user" ? "Y" : <HeartPulse size={18} />}
                  </span>
                  <div className={message.role === "user" ? "user-message" : "assistant-message"}>
                    {message.role === "assistant" && (
                      <div className="message-label">
                        Comfort AI <Sparkles size={12} />
                      </div>
                    )}
                    <p>{message.content}</p>
                    {message.role === "assistant" && message.recommendations?.length ? (
                      <div className="product-recommendations">
                        {message.recommendations.map((product) => {
                          const productKey = `${message.id}:${product.id}`;
                          const wasAdded = Boolean(addedProducts[productKey]);
                          return (
                            <article key={product.id} className="recommended-product">
                              <div className="recommended-image">
                                {product.imageUrl ? (
                                  <Image src={product.imageUrl} alt={product.name} width={100} height={100} unoptimized={shouldUnoptimizeProductImage(product.imageUrl)} />
                                ) : <Pill aria-hidden="true" />}
                              </div>
                              <div className="recommended-info">
                                <strong>{product.name}</strong>
                                <small>{product.reason}</small>
                                <span>GH₵ {Number(product.price).toFixed(2)}</span>
                              </div>
                              <button type="button" disabled={wasAdded || Boolean(product.prescriptionRequired)} onClick={() => addRecommendedProduct(message.id, product)}>
                                {product.prescriptionRequired ? "Prescription" : wasAdded ? "Added" : "Add"}
                              </button>
                            </article>
                          );
                        })}
                      </div>
                    ) : null}
                    <span className="message-time">{message.time}</span>
                  </div>
                </div>
              ))}
              {loading && (
                <div className="message-row">
                  <span className="assistant-avatar">
                    <HeartPulse size={18} />
                  </span>
                  <div className="typing" role="status" aria-label="Comfort AI is typing">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </section>
            {!messages.length && (
              <div className="trust-row">
                <span>
                  <ShieldCheck size={14} /> A thoughtful space for your wellbeing
                </span>
                <i />
                <span>
                  <BadgeCheck size={14} /> Pharmacy-focused guidance
                </span>
              </div>
            )}
          </div>
        </main>
        <footer className="composer-area">
          <div className="composer-wrap">
            {notice && (
              <div className="disclaimer">
                <ShieldCheck size={15} />
                <p>
                  A wellness guide, not a diagnosis. For serious symptoms, speak with a healthcare
                  professional.
                </p>
                <button
                  className="icon-button"
                  aria-label="Dismiss wellness notice"
                  onClick={() => setNotice(false)}
                >
                  <X size={14} />
                </button>
              </div>
            )}
            {messages.length > 0 && (
              <div className="quick-topics">
                {topics.slice(0, 4).map((topic) => (
                  <button key={topic.title} disabled={loading} onClick={() => send(topic.question)}>
                    {topic.title}
                    <Plus size={11} />
                  </button>
                ))}
              </div>
            )}
            {voiceNotice && (
              <p className={`voice-notice ${recording ? "is-listening" : ""}`} role="status">
                {voiceNotice}
              </p>
            )}
            <form onSubmit={submit} className="composer">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                aria-label="Your message"
                placeholder="Tell me how you’re feeling…"
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    send(input);
                  }
                }}
              />
              <div className="composer-actions">
                <button
                  type="button"
                  className={`mic-button ${recording ? "recording" : ""}`}
                  aria-label={recording ? "Stop voice input" : "Voice input"}
                  aria-pressed={recording}
                  onClick={voice}
                >
                  <Mic size={19} />
                </button>
                <span />
                <button
                  type="submit"
                  className="send-button"
                  aria-label="Send message"
                  disabled={!input.trim() || loading || !ready}
                >
                  <ArrowRight size={21} />
                </button>
              </div>
            </form>
            <div className="composer-bottom">
              <span>
                <Sparkles size={11} /> A little technology. A lot of care.
              </span>
              <button onClick={() => setModal("disclaimer")}>
                About Comfort AI <ChevronDown size={12} />
              </button>
            </div>
          </div>
        </footer>
      </div>
      <Dialog
        open={!!modal}
        onOpenChange={(open) => {
          if (!open) setModal("");
        }}
      >
        <DialogContent className="comfort-dialog">
          <span className="dialog-icon">
            <ShieldCheck size={26} />
          </span>
          <DialogTitle>{information.title}</DialogTitle>
          <DialogDescription>{information.text}</DialogDescription>
          <button className="dialog-action" onClick={() => setModal("")}>
            Got it <ArrowRight size={16} />
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
function ArrowUpRight() {
  return <ArrowRight size={14} className="angled-arrow" />;
}
