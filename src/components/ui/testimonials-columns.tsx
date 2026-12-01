"use client";
import React from "react";
import { MOTION } from "@/lib/motion";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

export const testimonials = [
  {
    text: "Excellent work. There's a lot of valuable information here, and I think we have some good opportunities to pursue. The email outreach program Aaron and I have been building is working, and we're seeing exactly what we set out to accomplish.",
    image: "avatars/Tom.webp",
    name: "Tom Hagen",
    role: "Utilicor Technologies",
  },
  {
    text: "Thank you for keeping an eye on things and taking good care of them while I was gone. Your efforts are much appreciated.",
    image: "avatars/Eric.webp",
    name: "Eric Udell",
    role: "Arizona Natural Health Center",
  },
  {
    text: "I am seeing 20+ per week accepting the invites, so it seems like a pretty good success rate to me.",
    image: "avatars/Nick.webp",
    name: "Nick Jarvis",
    role: "Pinnacle Logistics",
  },
  {
    text: "Aaron has been a great help, very reliable , and I really appreciate the updates he provides. His work has been amazing, and he always makes things easy for me to review and manage. I’m happy to trust him with additional work because I know he delivers quality results.",
    image: "avatars/Gloria.webp",
    name: "Gloria Cuttica",
    role: "Interopa Holidays",
  },
  {
    text: "I hired Aaron to help with admin tasks and he not only did what I asked very fast but went above and beyond. I would recommend his services to anyone.",
    image: "avatars/Stuart.webp",
    name: "Stuart Baker",
    role: "Forbes Trading LLC",
  },
  {
    text: "I trust and appreciate you. I have been taken advantage of before — that is why I triple check to make sure we are hitting our targets.",
    image: "avatars/Forest.webp",
    name: "Forest Hipp",
    role: "Legal Spark LLC",
  },
];

export const TestimonialsColumn = (props: {
  className?: string;
  testimonials: typeof testimonials;
  duration?: number;
  paused?: boolean;
}) => {
  // With reduced motion: no scrolling and no duplicate copy.
  const reduce = usePrefersReducedMotion() || !MOTION.testimonialScroll;
  return (
    <div className={`testimonial-track ${props.className ?? ""}`}>
      {/* CSS scroll (transform only). It pauses while the mouse is over the column. */}
      <div
        className={`flex flex-col gap-6 pb-6 ${reduce ? "" : "testimonial-scroll"}`}
        style={reduce ? undefined : {
          animationDuration: `${props.duration || 10}s`,
          animationPlayState: props.paused ? "paused" : undefined,
        }}
      >
        {[...new Array(reduce ? 1 : 2).fill(0).map((_, index) => (
          <React.Fragment key={index}>
            {props.testimonials.map(({ text, image, name, role }, i) => (
              <div
                className="p-6 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-lg shadow-[hsl(var(--primary)/8%)] max-w-xs w-full"
                key={i}
                aria-hidden={index === 1 ? true : undefined}
              >
                <p className="text-sm text-[hsl(var(--muted-foreground))] leading-relaxed">{text}</p>
                <div className="flex items-center gap-3 mt-5">
                  <img
                    width={40}
                    height={40}
                    src={image}
                    alt={name}
                    loading="lazy"
                    decoding="async"
                    className="h-10 w-10 rounded-full object-cover border border-[hsl(var(--border))]"
                  />
                  <div className="flex flex-col">
                    <div className="font-medium text-sm tracking-[-0.02em] leading-5 text-[hsl(var(--foreground))]">
                      {name}
                    </div>
                    <div className="text-xs leading-5 text-[hsl(var(--muted-foreground))] tracking-[-0.02em]">
                      {role}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </React.Fragment>
        ))]}
      </div>
    </div>
  );
};
