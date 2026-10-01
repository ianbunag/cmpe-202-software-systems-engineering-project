import {useEffect} from 'react';
import {Outlet} from 'react-router';

export default function PageTitle({title, children}) {
    useEffect(() => {
        if (title) {
            document.title = title;
        }
    }, [title]);

    return (
        <>
            <title>{title}</title>
            {children || <Outlet/>}
        </>
    );
}
