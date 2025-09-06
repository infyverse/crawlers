export interface GetPostsParams {
  url: string
  max?: number
  callback?: (posts: any[]) => Promise<void>
}

export interface Media {
  urls: {
    url: string
    mimeType: string
    poster?: string
    width?: number
    height?: number
  }[]
}

export interface Post {
  id: string
  url: string
  source: string
  user?: string
  media: Media[]
  createdAt: Date
  updatedAt: Date
}
