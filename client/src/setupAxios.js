import axios from 'axios';
import { API_CONFIG, DEFAULT_TIMEOUT, DEFAULT_HEADERS } from '@/config/api.config';

// Configure axios defaults
axios.defaults.baseURL = API_CONFIG.BASE_URL;
axios.defaults.timeout = DEFAULT_TIMEOUT;
axios.defaults.headers.common = DEFAULT_HEADERS;

export default axios;
  

