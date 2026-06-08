'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { ArrowLeft, Hash, TrendingUp } from 'lucide-react'
import { motion } from 'framer-motion'

interface TagItem {
  name: string
  count: number
  color: string
  category: string
  items: { type: string; title: string; id: string }[]
}

const TAG_COLORS = ['blue', 'amber', 'green', 'purple', 'rose']

export function HashtagView({ tagName }: { tagName: string }) {
  const { goBack, recentTags } = useAppStore()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Simulate loading - in production this would fetch from API
    const timer = setTimeout(() => setLoading(false), 500)
    return () => clearTimeout(timer)
  }, [tagName])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0f1a] flex items-center justify-center">
        <div className="animate-pulse text-slate-500">Loading #{tagName}...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0a0f1a]">
      <div className="bg-slate-900/80 border-b border-slate-800 sticky top-0 z-30 backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={goBack} className="text-slate-400 hover:text-white">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <div className="flex items-center gap-2">
            <span className="hashtag hashtag-blue text-base">
              <Hash className="w-4 h-4" />{tagName}
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="text-center py-16">
          <Hash className="w-16 h-16 text-slate-700 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white mb-2">#{tagName}</h2>
          <p className="text-slate-500 text-sm mb-6">
            All your notes, questions, and scratchpad entries tagged with #{tagName} will appear here.
          </p>
          <div className="flex flex-wrap gap-2 justify-center">
            {recentTags.length > 0 ? (
              recentTags.map(tag => (
                <Badge key={tag} variant="secondary" className={`hashtag ${
                  TAG_COLORS.indexOf(tag) >= 0 ? `hashtag-${TAG_COLORS[tag.length % TAG_COLORS.length]}` : 'hashtag-blue'
                }`}>
                  #{tag}
                </Badge>
              ))
            ) : (
              <p className="text-slate-600 text-sm">Start adding hashtags in your notes and questions!</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
