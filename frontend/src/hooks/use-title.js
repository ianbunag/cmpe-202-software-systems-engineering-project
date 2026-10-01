import {useEffect} from 'react';

export default function useTitle(title) {
    useEffect(() => {
        if (!title) {
            return;
        }

        const appName = import.meta.env.VITE_APP_NAME;
        document.title = title.includes(appName) ? title : `${title} | ${appName}`;
    }, [title]);
}
