import React from 'react'

interface CardProps {
  children: React.ReactNode
  className?: string
  hover?: boolean
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  hover = false,
}) => {
  return (
    <div
      className={`bg-vault-light rounded-xl p-6 shadow-lg ${hover ? 'hover:shadow-xl transition-shadow duration-300' : ''} ${className}`}
    >
      {children}
    </div>
  )
}
