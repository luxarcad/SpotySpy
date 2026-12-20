import * as React from "react"
import { cn } from "@/lib/utils"

interface MenuToggleIconProps extends React.SVGProps<SVGSVGElements> {
    open: boolean
    duration?: number
}

export function MenuToggleIcon({
    open,
    duration = 300,
    className,
    ...props
}: MenuToggleIconProps) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={cn("transition-transform", className)}
            style={{ transitionDuration: `${duration}ms`}}
            aria-hidden="true"
            {...props}>
                <path 
                    d="M4 6h16"
                    className="origin-center transition-all"
                    style={{
                        transitionDuration: `${duration}ms`,
                        transform: open ? "translateY(6px) rotate(45deg)" : "none",
                    }}/>

                    <path 
                        d="M4 12h16"
                        className="transition-opacity"
                        style={{
                            transitionDuration: `${duration}ms`,
                            opacity: open ? 0 : 1,
                        }}/>
                        <path 
                            d="M4 18h16"
                            className="origin-center transition-all"
                            style={{
                                transitionDuration: `${duration}ms`,
                                transform: open ? "translateY(-6px) rotate(-45deg)" : "none"
                            }}/>
            </svg>
    )
}