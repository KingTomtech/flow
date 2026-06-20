import axios from 'axios'

const http = axios.create({ baseURL: '/api' })

export const api = {
  // V1
  v1: {
    homepage: () => http.get('/v1/homepage').then(r => r.data),
    search: (q, subject_type = 0, page = 1, per_page = 24) =>
      http.get('/v1/search', { params: { q, subject_type, page, per_page } }).then(r => r.data),
    trending: (page = 0, per_page = 18) =>
      http.get('/v1/trending', { params: { page, per_page } }).then(r => r.data),
    popularSearch: () => http.get('/v1/popular-search').then(r => r.data),
    suggestions: (q, per_page = 10) =>
      http.get('/v1/suggestions', { params: { q, per_page } }).then(r => r.data),
    hot: () => http.get('/v1/hot').then(r => r.data),
    stream: (subject_id, season = 1, episode = 1, detail_path = '') =>
      http.get('/v1/stream', { params: { subject_id, season, episode, detail_path } }).then(r => r.data),
  },

  // V2
  v2: {
    homepage: () => http.get('/v2/homepage').then(r => r.data),
    search: (q, subject_type = 0, page = 1, per_page = 24) =>
      http.get('/v2/search', { params: { q, subject_type, page, per_page } }).then(r => r.data),
    itemDetails: (subject_id) =>
      http.get('/v2/item-details', { params: { subject_id } }).then(r => r.data),
  },

  // V3
  v3: {
    homepage: (tab_id = 0, page = 1) =>
      http.get('/v3/homepage', { params: { tab_id, page } }).then(r => r.data),
    search: (q, subject_type = 0, page = 1, per_page = 20) =>
      http.get('/v3/search', { params: { q, subject_type, page, per_page } }).then(r => r.data),
    searchV2: (q, tab_id = 'All', subject_type = 0, page = 1) =>
      http.get('/v3/search-v2', { params: { q, tab_id, subject_type, page } }).then(r => r.data),
    itemDetails: (subject_id, include_seasons = false) =>
      http.get('/v3/item-details', { params: { subject_id, include_seasons } }).then(r => r.data),
    seasons: (subject_id) =>
      http.get('/v3/seasons', { params: { subject_id } }).then(r => r.data),
    downloads: (subject_id, resolution = 'best', page = 1) =>
      http.get('/v3/downloads', { params: { subject_id, resolution, page } }).then(r => r.data),
    captions: (subject_id, resource_id) =>
      http.get('/v3/captions', { params: { subject_id, resource_id } }).then(r => r.data),
  },

  // Meta
  tabs: () => http.get('/tabs').then(r => r.data),
  resolutions: () => http.get('/resolutions').then(r => r.data),
}
