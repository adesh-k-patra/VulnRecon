import { configureStore } from '@reduxjs/toolkit'

import authReducer from '@/store/authSlice'
import dataReducer from '@/store/dataSlice'

export default configureStore({
    reducer: {
        auth: authReducer, 
        data: dataReducer
    },
})