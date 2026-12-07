import {useLayoutEffect, useMemo} from 'react';
import {useLocation, useNavigationType} from 'react-router';
import {createScrollRestoration} from '../services/scroll-restoration.js';

export default function NavigationScroll() {
    const {key} = useLocation();
    const navigationType = useNavigationType();
    const restoration = useMemo(() => createScrollRestoration(window), []);

    useLayoutEffect(() => restoration.start(), [restoration]);
    useLayoutEffect(() => {
        restoration.navigate(key, navigationType);
    }, [restoration, key, navigationType]);

    return null;
}
